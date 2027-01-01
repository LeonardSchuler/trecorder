import logging
import shutil
import tempfile
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, Form, HTTPException, Request, Response, UploadFile, status
from fastapi.middleware.trustedhost import TrustedHostMiddleware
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


def require_same_origin(request: Request) -> None:
    """Rejects state-changing requests that a browser sends on behalf of another website.

    Browsers always send `Origin` with cross-origin POSTs, so a foreign origin means
    some other page is trying to use the API. Requests without `Origin` come from
    non-browser clients such as curl and are allowed.
    """
    if request.method in ("GET", "HEAD", "OPTIONS"):
        return
    origin = request.headers.get("origin")
    if origin is not None and origin != f"{request.url.scheme}://{request.headers.get('host')}":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Cross-origin requests are not allowed")


app = FastAPI(title="Recorder", lifespan=lifespan, dependencies=[Depends(require_same_origin)])
# The server only listens locally. Rejecting other host names blocks DNS rebinding,
# where a website points its own domain at 127.0.0.1 to reach the API as same-origin.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])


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
