"""In-memory transcription jobs, processed one at a time in a background thread.

Jobs are lost on restart, which is fine for a single-user tool.
"""

import logging
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field

from trecorder.transcribe import Segment, transcribe

logger = logging.getLogger(__name__)

Status = Literal["queued", "processing", "done", "failed"]


class Transcription(BaseModel):
    id: str = Field(default_factory=lambda: uuid.uuid4().hex)
    status: Status = "queued"
    progress: float = 0.0
    segments: list[Segment] | None = None
    error: str | None = None


_jobs: dict[str, Transcription] = {}
# One worker: transcription saturates the CPU, so running jobs in parallel gains nothing.
_executor = ThreadPoolExecutor(max_workers=1)


def get(job_id: str) -> Transcription | None:
    return _jobs.get(job_id)


def submit(audio: Path, language: str | None) -> Transcription:
    job = Transcription()
    _jobs[job.id] = job
    _executor.submit(_run, job, audio, language)
    return job


def _run(job: Transcription, audio: Path, language: str | None) -> None:
    job.status = "processing"
    try:
        job.segments = transcribe(audio, language, lambda fraction: setattr(job, "progress", fraction))
        job.progress = 1.0
        job.status = "done"
    except Exception as error:
        logger.exception("Transcription %s failed", job.id)
        job.error = str(error) or type(error).__name__
        job.status = "failed"
    finally:
        audio.unlink(missing_ok=True)


def shutdown() -> None:
    _executor.shutdown(wait=False, cancel_futures=True)
