"""
Serves the game folder on a free port, with the right type for modules (Windows can get it wrong).
With RELEASE=1 it copies a web host: the game sits under /lamplighter/, only files in Git are served, and upper and lower case matter.
"""
import contextlib, functools, http.server, os, pathlib, subprocess, threading, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent

RELEASE = os.environ.get("RELEASE") == "1"
BASE = "/lamplighter" if RELEASE else ""
TRACKED = set(subprocess.run(["git", "ls-files", "--cached"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split("\n")) if RELEASE else set()

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 64  # The page asks for many modules at once.
    daemon_threads = True

class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # Reused connections; one per file is sometimes reset on Windows.
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}
    def translate_path(self, path):
        if not RELEASE: return super().translate_path(path)
        name = urllib.parse.unquote(path.split("?")[0])
        inside = name.startswith(BASE + "/")
        name = (name[len(BASE):] if inside else name).lstrip("/") or "index.html"
        # The test robot loads its own copy of the rules from the root; the game may not.
        allowed = name in TRACKED and (inside or name.startswith(("tests/", "src/sim/", "data/")))
        return str(ROOT / name) if allowed else str(ROOT / "not-found")
    def log_message(self, *args): pass

@contextlib.contextmanager
def serve():
    if os.environ.get("LIVE"):
        yield os.environ["LIVE"].rstrip("/")
        return
    server = Server(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try: yield f"http://127.0.0.1:{server.server_port}{BASE}"
    finally: server.shutdown()
