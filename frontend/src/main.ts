import './style.css'
import { setupRecordButton } from './record-button.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
<section id="center">
  <div>
    <h1>AI Recorder</h1>
    <p>Record audio and get a transcript.</p>
  </div>
  <button id="record" type="button"></button>
</section>
`

setupRecordButton(document.querySelector<HTMLButtonElement>('#record')!)
