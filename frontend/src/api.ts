import type { Recording } from './recorder.ts'

const POLL_INTERVAL_MS = 2000

export interface Segment {
  speaker: string
  channel: number
  start: number
  end: number
  text: string
}

export interface Transcription {
  id: string
  status: 'queued' | 'processing' | 'done' | 'failed'
  progress: number
  segments: Segment[] | null
  error: string | null
}

function errorMessage(body: unknown, status: number) {
  const detail = (body as { detail?: unknown } | null)?.detail
  return typeof detail === 'string' ? detail : `Request failed (${status}).`
}

/**
 * Uploads a recording and returns the URL of the new transcription.
 * Uses XMLHttpRequest because fetch cannot report upload progress.
 */
export function createTranscription(
  recording: Recording,
  onProgress: (fraction: number) => void,
): Promise<string> {
  const form = new FormData()
  form.append('audio', recording.blob, `recording.${recording.extension}`)

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/transcriptions')
    xhr.responseType = 'json'
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total)
    })
    xhr.addEventListener('load', () => {
      const location = xhr.getResponseHeader('Location')
      if (xhr.status === 202 && location) resolve(location)
      else reject(new Error(errorMessage(xhr.response, xhr.status)))
    })
    xhr.addEventListener('error', () => reject(new Error('Could not reach the server.')))
    xhr.send(form)
  })
}

/** Polls a transcription until it is done, reporting intermediate states. */
export async function waitForTranscription(
  url: string,
  onUpdate: (transcription: Transcription) => void,
): Promise<Segment[]> {
  for (;;) {
    const response = await fetch(url)
    const body = await response.json().catch(() => null)
    if (!response.ok) throw new Error(errorMessage(body, response.status))

    const transcription = body as Transcription
    if (transcription.status === 'done') return transcription.segments ?? []
    if (transcription.status === 'failed') throw new Error(transcription.error ?? 'Transcription failed.')
    onUpdate(transcription)
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
  }
}
