# Recorder backend

FastAPI service that transcribes call recordings with [faster-whisper](https://github.com/SYSTRAN/faster-whisper).

The frontend uploads a stereo recording: the left channel is the microphone ("You"),
the right channel is the system audio ("Them"). Each channel is transcribed separately
and the segments are merged by time.

## Run

```sh
uv run fastapi dev src/backend/main.py
```

The frontend dev server (`npm run dev` in `../frontend`) proxies `/api` to `localhost:8000`.
The first transcription downloads the Whisper model.

## API

- `POST /api/transcriptions` (multipart: `audio` file, optional `language` such as `de`)
  → `202 Accepted` with a `Location` header pointing to the new transcription.
- `GET /api/transcriptions/{id}` → `{id, status, progress, segments, error}` where `status` is
  `queued`, `processing`, `done` or `failed`. Poll until `done` or `failed`.

Jobs are kept in memory and processed one at a time; they are lost on restart.

## Configuration

| Variable                        | Default                     | Notes                                                           |
| ------------------------------- | --------------------------- | --------------------------------------------------------------- |
| `RECORDER_WHISPER_MODEL`        | `small`                     | e.g. `tiny`, `base`, `medium`, `large-v3-turbo`                 |
| `RECORDER_WHISPER_DEVICE`       | `cpu`                       | `mps` (Apple GPU) is experimental                               |
| `RECORDER_WHISPER_COMPUTE_TYPE` | `int8` on CPU, else default |                                                                 |
| `RECORDER_LANGUAGE`             | auto-detect                 | Default language; the `language` upload field overrides it      |
