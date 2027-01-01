import './style.css'
import { setupRecordButton } from './record-button.ts'
import { setupTranscript } from './transcript.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
<section id="center">
  <div>
    <h1>AI Recorder</h1>
    <p>Record audio and get a transcript.</p>
  </div>
  <button id="record" type="button"></button>
</section>
<section id="transcript"></section>
`

const transcript = setupTranscript(document.querySelector<HTMLElement>('#transcript')!)
setupRecordButton(document.querySelector<HTMLButtonElement>('#record')!, (recording) => {
  void transcript.transcribe(recording)
})
