import './transcript.css'
import { createTranscription, waitForTranscription, type Segment } from './api.ts'
import type { Recording } from './recorder.ts'

interface Turn {
  speaker: string
  channel: number
  start: number
  text: string
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function formatTime(seconds: number) {
  const total = Math.floor(seconds)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`
}

/** Joins consecutive segments of the same speaker into one turn. */
function toTurns(segments: Segment[]): Turn[] {
  const turns: Turn[] = []
  for (const { speaker, channel, start, text } of segments) {
    const last = turns.at(-1)
    if (last?.channel === channel) last.text += ` ${text}`
    else turns.push({ speaker, channel, start, text })
  }
  return turns
}

function percent(fraction: number) {
  return `${Math.round(fraction * 100)}%`
}

export function setupTranscript(element: HTMLElement) {
  element.classList.add('transcript')
  element.hidden = true
  element.innerHTML = `
    <header>
      <h2>Transcript</h2>
      <div class="actions">
        <button type="button" class="copy" hidden>Copy</button>
        <button type="button" class="download">Download audio</button>
      </div>
    </header>
    <p class="status" role="status"></p>
    <ol class="turns"></ol>
  `
  const copyButton = element.querySelector<HTMLButtonElement>('.copy')!
  const downloadButton = element.querySelector<HTMLButtonElement>('.download')!
  const status = element.querySelector<HTMLParagraphElement>('.status')!
  const list = element.querySelector<HTMLOListElement>('.turns')!

  let recording: Recording | undefined
  let recordedAt = new Date()
  let turns: Turn[] = []
  // Bumped per recording so updates from an older, still-running transcription are ignored.
  let generation = 0

  const setStatus = (text: string, isError = false) => {
    status.textContent = text
    status.hidden = text === ''
    status.classList.toggle('error', isError)
  }

  const renderTurns = () => {
    list.replaceChildren(
      ...turns.map((turn) => {
        const item = document.createElement('li')
        item.dataset.channel = String(turn.channel)
        const time = document.createElement('time')
        time.textContent = formatTime(turn.start)
        const speaker = document.createElement('strong')
        speaker.textContent = turn.speaker
        const text = document.createElement('p')
        text.textContent = turn.text
        item.append(time, speaker, text)
        return item
      }),
    )
    copyButton.hidden = turns.length === 0
  }

  downloadButton.addEventListener('click', () => {
    if (!recording) return
    const stamp = recordedAt.toISOString().replace(/[:.]/g, '-')
    download(recording.blob, `recording-${stamp}.${recording.extension}`)
  })

  copyButton.addEventListener('click', async () => {
    const text = turns.map((turn) => `[${formatTime(turn.start)}] ${turn.speaker}: ${turn.text}`).join('\n')
    await navigator.clipboard.writeText(text)
    copyButton.textContent = 'Copied'
    setTimeout(() => (copyButton.textContent = 'Copy'), 1500)
  })

  /** Uploads a finished recording and shows its transcript once the server is done. */
  async function transcribe(newRecording: Recording) {
    const current = ++generation
    recording = newRecording
    recordedAt = new Date()
    turns = []
    renderTurns()
    element.hidden = false

    try {
      setStatus('Uploading…')
      const url = await createTranscription(recording, (fraction) => {
        if (current === generation) setStatus(`Uploading… ${percent(fraction)}`)
      })
      const segments = await waitForTranscription(url, ({ status, progress }) => {
        if (current !== generation) return
        setStatus(status === 'queued' ? 'Waiting for the server…' : `Transcribing… ${percent(progress)}`)
      })
      if (current !== generation) return
      turns = toTurns(segments)
      renderTurns()
      setStatus(turns.length === 0 ? 'No speech detected.' : '')
    } catch (error) {
      if (current !== generation) return
      console.error(error)
      // The audio stays downloadable, so nothing is lost if the backend fails.
      setStatus(`Transcription failed: ${error instanceof Error ? error.message : String(error)}`, true)
    }
  }

  return { transcribe }
}
