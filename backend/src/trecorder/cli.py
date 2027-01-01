"""The `trecorder` command: serves the app and opens it in the browser."""

import argparse
import threading
import time
import webbrowser

import uvicorn

# Away from common dev ports (3000, 5173, 8000, 8080, ...) and below the OS ephemeral port ranges.
# Keep it stable: an installed PWA is tied to its origin, including the port.
DEFAULT_PORT = 23187


def main() -> None:
    parser = argparse.ArgumentParser(description="Serve the Recorder app.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--no-browser", action="store_true", help="do not open the app in the browser")
    args = parser.parse_args()

    server = uvicorn.Server(uvicorn.Config("trecorder.main:app", host=args.host, port=args.port))
    if not args.no_browser:
        threading.Thread(target=_open_when_started, args=(server, f"http://localhost:{args.port}"), daemon=True).start()
    server.run()


def _open_when_started(server: uvicorn.Server, url: str) -> None:
    while not server.started:
        if server.should_exit:
            return
        time.sleep(0.1)
    webbrowser.open(url)
