const MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/ogg;codecs=opus',
  'audio/mp4', // Safari
]

export interface Recording {
  blob: Blob
  extension: string
}

export interface Recorder {
  stop(): Promise<Recording>
}

/**
 * Records the microphone mixed with system/tab audio ("speakers").
 *
 * Browsers have no API to capture speaker output directly, so the speaker side
 * comes from getDisplayMedia: the user picks a tab (or, on Windows/ChromeOS, the
 * whole screen) and ticks "share audio". Throws if the user cancels either
 * prompt or shares without audio.
 */
export async function startRecording(onShareEnded: () => void): Promise<Recorder> {
  const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type))
  if (!mimeType) throw new Error('This browser cannot record audio.')

  const mic = await navigator.mediaDevices.getUserMedia({ audio: true })

  let display: MediaStream
  try {
    // Chrome rejects audio-only requests, so ask for video and drop it below.
    // The picker can't be skipped or preselect a window, but these hints open it on
    // the "Window" tab with system audio offered.
    const options: DisplayMediaStreamOptions & { systemAudio?: 'include' | 'exclude' } = {
      video: { displaySurface: 'window' },
      audio: true,
      systemAudio: 'include', // not in TypeScript's DOM types yet
    }
    display = await navigator.mediaDevices.getDisplayMedia(options)
  } catch (error) {
    mic.getTracks().forEach((track) => track.stop())
    throw error
  }
  display.getVideoTracks().forEach((track) => track.stop())

  const streams = [mic, display]
  const stopStreams = () => streams.forEach((s) => s.getTracks().forEach((t) => t.stop()))

  if (display.getAudioTracks().length === 0) {
    stopStreams()
    throw new Error('No speaker audio was shared. Tick "Share audio" in the picker.')
  }

  // Fires when the user clicks the browser's "Stop sharing" (not on our own stop()).
  display.getAudioTracks()[0].addEventListener('ended', onShareEnded)

  // Mix both sources into a single stream for the recorder.
  const context = new AudioContext()
  const destination = context.createMediaStreamDestination()
  for (const stream of [mic, new MediaStream(display.getAudioTracks())]) {
    context.createMediaStreamSource(stream).connect(destination)
  }

  const recorder = new MediaRecorder(destination.stream, { mimeType })
  const chunks: Blob[] = []
  recorder.addEventListener('dataavailable', (event) => chunks.push(event.data))
  recorder.start()

  return {
    stop: () =>
      new Promise((resolve) => {
        recorder.addEventListener('stop', () => {
          stopStreams()
          void context.close()
          const type = recorder.mimeType
          const extension = type.includes('webm') ? 'webm' : type.includes('ogg') ? 'ogg' : 'm4a'
          resolve({ blob: new Blob(chunks, { type }), extension })
        })
        recorder.stop()
      }),
  }
}
