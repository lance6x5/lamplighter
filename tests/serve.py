"""Serves the game folder on a free port, with the right type for modules (Windows can get it wrong)."""
import contextlib, functools, http.server, pathlib, threading

ROOT = pathlib.Path(__file__).resolve().parent.parent

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 64  # The page asks for many modules at once.
    daemon_threads = True

class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # Reused connections; one per file is sometimes reset on Windows.
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}
    def log_message(self, *args): pass

@contextlib.contextmanager
def serve():
    server = Server(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try: yield f"http://127.0.0.1:{server.server_port}"
    finally: server.shutdown()
