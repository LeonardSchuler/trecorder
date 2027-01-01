# trecorder

Records both sides of a call in the browser and turns it into a speaker-labelled transcript.

- **Frontend** ([frontend/](frontend/)): Vite + TypeScript, installable as a progressive web app.
  Records the microphone and the system audio (via window/tab sharing) into one stereo file:
  left channel is you, right channel is them. After stopping, the recording is uploaded and
  the transcript is shown once it is ready.
- **Backend** ([backend/](backend/)): FastAPI service that transcribes each channel with
  [faster-whisper](https://github.com/SYSTRAN/faster-whisper) and merges the segments by time.
  It also serves the built frontend, and is published to PyPI as `trecorder`.
  See [backend/README.md](backend/README.md) for installation, the API and configuration.

## Install

```sh
uv tool install trecorder
trecorder
```

See [backend/README.md](backend/README.md) for details.

## Develop

Requirements:

- [uv](https://docs.astral.sh/uv/) (installs Python 3.14 and the backend dependencies)
- Node.js with npm
- Chrome (system audio capture and PWA installation are tested there)

Start the backend with auto-reload (listens on `localhost:8000`):

```sh
cd backend
uv run fastapi dev src/trecorder/main.py
```

In a second terminal, start the frontend dev server:

```sh
cd frontend
npm install
npm run dev
```

Open the printed URL (usually http://localhost:5173). The dev server proxies `/api` to the backend.

The service worker and install prompt only exist in the production build. `npm run build`
writes it into the Python package ([backend/src/trecorder/static/](backend/src/trecorder/static/)),
where the backend serves it:

```sh
cd frontend && npm run build && cd ..
cd backend && uv run trecorder
```

## Release

Versions follow [semantic versioning](https://semver.org) and are derived from
[Conventional Commits](https://www.conventionalcommits.org) by
[release-please](https://github.com/googleapis/release-please): `fix:` bumps the patch version,
`feat:` the minor version, and `feat!:` or a `BREAKING CHANGE:` footer the major version
(the minor version while below 1.0). Breaking changes include the default port, CLI flags,
environment variables and the HTTP API.

On every push to `main`, [.github/workflows/publish.yml](.github/workflows/publish.yml) updates
a release PR with the next version and [CHANGELOG.md](CHANGELOG.md). Merging it tags the release,
builds the frontend and the wheel, checks that the app starts, and publishes to PyPI.
Configuration: [release-please-config.json](release-please-config.json).
