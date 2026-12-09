import './record-button.css'

const MIC_SVG = `
<svg class="mic" viewBox="0 0 64 64" aria-hidden="true">
  <g class="stand">
    <path d="M19 30v2a13 13 0 0 0 26 0v-2" />
    <path d="M32 45v7M25 52h14" />
  </g>
  <rect class="capsule" x="25" y="10" width="14" height="26" rx="7" />
</svg>`

export function setupRecordButton(element: HTMLButtonElement) {
  let recording = false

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

  element.addEventListener('click', () => {
    recording = !recording
    render()
    // The mic drops back onto its stand every time recording starts or stops.
    drop()
  })

  render()
  drop()
}
