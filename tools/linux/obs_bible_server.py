#!/usr/bin/env python3
"""Local file server for the OBS Bible dock and overlay (127.0.0.1 only)."""
import argparse
import http.server
import os
import sys
import urllib.parse
import urllib.request

HEALTH_BODY = b"obs-bible-server:ok\n"
FOLDERS = ("obs-bible-plugin-dock", "obs-bible-plugin-browser", "obs-bible-search")
TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
}


def parse_port(value):
    try:
        port = int(value)
    except ValueError:
        port = 0
    if not 1 <= port <= 65535:
        sys.exit("OBS_BIBLE_PORT must be a number between 1 and 65535.")
    return port


def is_ready(port):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(f"http://127.0.0.1:{port}/healthz", timeout=1) as response:
            return response.read(100) == HEALTH_BODY
    except Exception:
        return False


class Handler(http.server.BaseHTTPRequestHandler):
    root = "."

    def log_message(self, *args):
        pass

    def reply(self, status, content_type, body, extra=()):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        for name, value in extra:
            self.send_header(name, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_GET(self):
        plain = "text/plain; charset=utf-8"
        path = urllib.parse.unquote(self.path.split("?", 1)[0])
        if path == "/healthz":
            return self.reply(200, plain, HEALTH_BODY)
        if path == "/":
            return self.reply(302, plain, b"", [("Location", "/obs-bible-plugin-dock/index.html")])
        # Serve only the plugin folders, and never a path that escapes them.
        for folder in FOLDERS:
            if not path.startswith(f"/{folder}/") or "\0" in path:
                continue
            base = os.path.realpath(os.path.join(self.root, folder)) + os.sep
            file = os.path.realpath(os.path.join(self.root, path.lstrip("/")))
            if path.endswith("/"):
                file = os.path.join(file, "index.html")
            if file.startswith(base) and os.path.isfile(file):
                with open(file, "rb") as handle:
                    body = handle.read()
                extension = os.path.splitext(file)[1].lower()
                return self.reply(200, TYPES.get(extension, "application/octet-stream"), body)
        self.reply(404, plain, b"Not found")

    do_HEAD = do_GET


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", default=os.path.join(os.path.dirname(__file__), "..", ".."))
    parser.add_argument("--port", default=os.environ.get("OBS_BIBLE_PORT", "8765"))
    parser.add_argument("--check", action="store_true", help="exit 0 if the server is running")
    args = parser.parse_args()
    port = parse_port(args.port)
    if args.check:
        sys.exit(0 if is_ready(port) else 1)

    Handler.root = os.path.abspath(args.root)
    try:
        server = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    except OSError as error:
        sys.exit(f"Port {port} is in use by another program ({error}).")
    print(f"OBS Bible server running at http://127.0.0.1:{port}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
