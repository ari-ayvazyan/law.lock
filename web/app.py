"""Web-Container von law.lock: liefert die Seiten aus web/public und /healthz für den Deploy."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/healthz":
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(b"ok")
            return
        super().do_GET()


ThreadingHTTPServer(("0.0.0.0", 8080), partial(Handler, directory="/public")).serve_forever()
