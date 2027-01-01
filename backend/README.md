# trecorder

Records both sides of a call in the browser and turns it into a speaker-labelled transcript,
locally on your machine with [faster-whisper](https://github.com/SYSTRAN/faster-whisper).

## Install

With [uv](https://docs.astral.sh/uv/):

```sh
uv tool install trecorder
trecorder
```

This serves the app on http://localhost:23187 and opens it in the browser (`--port` changes
the port, `--no-browser` skips opening it). In Chrome, click the install icon on the right of
the address bar to install it as an app; it only works while `trecorder` is running.

Update with `uv tool upgrade trecorder`.

The first transcription downloads the Whisper model, so it takes a while. When recording, the
browser first asks for the microphone, then for a window or tab to share. Tick **Share audio**
in the picker, otherwise there is no audio from the other side.

## How it works

The browser records the microphone on the left channel ("You") and the system audio on the
right channel ("Them"). Each channel is transcribed separately and the segments are merged by time.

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

Source and development setup: https://github.com/LeonardSchuler/trecorder
