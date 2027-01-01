# Recorder

Records both sides of a call in the browser and turns it into a speaker-labelled transcript.

- **Frontend** ([frontend/](frontend/)): Vite + TypeScript, installable as a progressive web app.
  Records the microphone and the system audio (via window/tab sharing) into one stereo file:
  left channel is you, right channel is them. After stopping, the recording is uploaded and
  the transcript is shown once it is ready.
- **Backend** ([backend/](backend/)): FastAPI service that transcribes each channel with
  [faster-whisper](https://github.com/SYSTRAN/faster-whisper) and merges the segments by time.
  See [backend/README.md](backend/README.md) for the API and configuration.

## Requirements

- [uv](https://docs.astral.sh/uv/) (installs Python 3.14 and the backend dependencies)
- Node.js with npm
- Chrome (system audio capture and PWA installation are tested there)

## Run

Start the backend (listens on `localhost:8000`):

```sh
cd backend
uv run fastapi dev src/backend/main.py
```

The first transcription downloads the Whisper model, so it takes a while.

In a second terminal, start the frontend dev server:

```sh
cd frontend
npm install
npm run dev
```

Open the printed URL (usually http://localhost:5173). The dev server proxies `/api` to the backend.

When recording, the browser first asks for the microphone, then for a window or tab to share.
Tick **Share audio** in the picker, otherwise there is no audio from the other side.

## Test the progressive web app

The service worker and install prompt only exist in the production build:

```sh
cd frontend
npm run build
npm run preview
```

Open the printed URL (usually http://localhost:4173) in Chrome and click the install icon
on the right of the address bar. The app then opens in its own window. The backend must
still be running; the preview server proxies `/api` the same way as the dev server.
