import logging
import shutil
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

from fastapi import FastAPI, Form, HTTPException, Response, UploadFile, status
from fastapi.staticfiles import StaticFiles

from trecorder import jobs

logger = logging.getLogger(__name__)

# The production build of the frontend, written here by `npm run build` in frontend/
# so that it ships inside the wheel.
FRONTEND_DIR = Path(__file__).parent / "static"


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    jobs.shutdown()


app = FastAPI(title="Recorder", lifespan=lifespan)


# Plain `def` so FastAPI runs it in a thread pool: copying a large upload blocks.
@app.post("/api/transcriptions", status_code=status.HTTP_202_ACCEPTED)
def create_transcription(
    audio: UploadFile,
    response: Response,
    language: Annotated[str | None, Form()] = None,
) -> jobs.Transcription:
    """Upload a stereo recording (left: you, right: them) and start transcribing it."""
    suffix = Path(audio.filename or "").suffix
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as file:
        shutil.copyfileobj(audio.file, file)

    job = jobs.submit(Path(file.name), language)
    response.headers["Location"] = app.url_path_for("get_transcription", job_id=job.id)
    return job


@app.get("/api/transcriptions/{job_id}")
def get_transcription(job_id: str) -> jobs.Transcription:
    job = jobs.get(job_id)
    if job is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transcription not found")
    return job


# Mounted last so the API routes above take precedence.
if FRONTEND_DIR.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
else:
    logger.warning("Frontend not found at %s, serving the API only. Run `npm run build` in frontend/.", FRONTEND_DIR)
