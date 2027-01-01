"""Turns a stereo call recording into a speaker-labelled transcript.

The frontend records the microphone on the left channel and the system audio
on the right, so each channel holds exactly one side of the call. Each channel
is transcribed on its own and the segments are merged by start time.
"""

import os
from collections.abc import Callable
from functools import cache
from pathlib import Path

import av
import numpy as np
from faster_whisper import WhisperModel
from pydantic import BaseModel

SAMPLE_RATE = 16_000
SPEAKERS = ("You", "Them")  # indexed by channel

MODEL_NAME = os.environ.get("RECORDER_WHISPER_MODEL", "small")
DEVICE = os.environ.get("RECORDER_WHISPER_DEVICE", "cpu")  # "mps" is experimental on Apple Silicon
COMPUTE_TYPE = os.environ.get("RECORDER_WHISPER_COMPUTE_TYPE", "int8" if DEVICE == "cpu" else "default")
DEFAULT_LANGUAGE = os.environ.get("RECORDER_LANGUAGE") or None  # None = auto-detect


class Segment(BaseModel):
    speaker: str
    channel: int
    start: float
    end: float
    text: str


@cache
def model() -> WhisperModel:
    # Loaded on first use (downloads the weights the first time) and kept in memory.
    return WhisperModel(MODEL_NAME, device=DEVICE, compute_type=COMPUTE_TYPE)


def decode(path: Path) -> list[np.ndarray]:
    """Decodes to one float32 16 kHz array per channel (left: you, right: them).

    Not faster_whisper.decode_audio: it passes an option newer PyAV versions reject.
    """
    resampler = av.AudioResampler(format="s16", layout="stereo", rate=SAMPLE_RATE)
    chunks: list[np.ndarray] = []
    with av.open(str(path)) as container:
        for frame in container.decode(audio=0):
            chunks.extend(f.to_ndarray() for f in resampler.resample(frame))
        chunks.extend(f.to_ndarray() for f in resampler.resample(None))  # flush

    if not chunks:
        raise ValueError("The recording contains no audio.")

    # Packed s16 frames are (1, samples * channels), interleaved L R L R ...
    samples = np.concatenate(chunks, axis=1).reshape(-1, 2).T
    audio = samples.astype(np.float32) / 32768.0
    return [audio[0], audio[1]]


def preprocess(channels: list[np.ndarray]) -> list[np.ndarray]:
    """Hook for server-side audio processing (filtering, separation, ...)."""
    return channels


def transcribe_channel(audio: np.ndarray, language: str | None, on_progress: Callable[[float], None]):
    segments, info = model().transcribe(
        audio,
        language=language,
        vad_filter=True,  # skip silence, where Whisper tends to hallucinate
        condition_on_previous_text=False,  # avoids repetition loops on long recordings
    )
    for segment in segments:  # lazy: decoding happens while iterating
        on_progress(segment.end / info.duration if info.duration else 1.0)
        yield segment


def transcribe(path: Path, language: str | None, on_progress: Callable[[float], None]) -> list[Segment]:
    language = language or DEFAULT_LANGUAGE
    channels = preprocess(decode(path))

    result: list[Segment] = []
    for channel, audio in enumerate(channels):
        report = lambda fraction, channel=channel: on_progress((channel + fraction) / len(channels))
        for segment in transcribe_channel(audio, language, report):
            text = segment.text.strip()
            if text:
                result.append(
                    Segment(
                        speaker=SPEAKERS[channel],
                        channel=channel,
                        start=segment.start,
                        end=segment.end,
                        text=text,
                    )
                )
    result.sort(key=lambda segment: segment.start)
    return result
