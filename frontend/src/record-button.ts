import './record-button.css'
import { startRecording, type Recorder } from './recorder.ts'

const MIC_SVG = `
<svg class="mic" viewBox="0 0 64 64" aria-hidden="true">
  <g class="stand">
    <path d="M19 30v2a13 13 0 0 0 26 0v-2" />
    <path d="M32 45v7M25 52h14" />
  </g>
  <rect class="capsule" x="25" y="10" width="14" height="26" rx="7" />
</svg>`

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function setupRecordButton(element: HTMLButtonElement) {
  let recording = false
  let busy = false
  let recorder: Recorder | undefined

  const drop = () => {
    // Restart the CSS animation: remove the class, force reflow, add it back.
    element.classList.remove('drop')
    void element.offsetWidth
    element.classList.add('drop')
  }

  element.classList.add('record-button')
  element.innerHTML = `${MIC_SVG}<span class="label"></span>`
  const label = element.querySelector<HTMLSpanElement>('.label')!

  const render = () => {
    element.classList.toggle('recording', recording)
    element.setAttribute('aria-pressed', String(recording))
    label.textContent = recording ? 'Stop recording' : 'Start recording'
  }

  const toggle = async () => {
    if (busy) return
    busy = true
    try {
      if (!recorder) {
        // Clicking "Stop sharing" in the browser ends the recording like the button does.
        recorder = await startRecording(() => void toggle())
      } else {
        const { blob, extension } = await recorder.stop()
        recorder = undefined
        download(blob, `recording-${new Date().toISOString()}.${extension}`)
      }
    } catch (error) {
      // Cancelled permission/share prompts end up here too.
      console.error(error)
      alert(error instanceof Error ? error.message : String(error))
    } finally {
      busy = false
    }
    recording = recorder !== undefined
    render()
    // The mic drops back onto its stand every time recording starts or stops.
    drop()
  }

  element.addEventListener('click', toggle)

  render()
  drop()
}
