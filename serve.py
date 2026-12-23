"""Local static server for TFM's Retro Bowl Ultimate.

The game asks for /html5game/..., /fields/..., /beta/... and /icons/... from
the site root. In this mirror most of these files are stored under assets/,
so this server falls back to assets/ when the direct path does not exist.
"""
import http.server
import os
import posixpath
import urllib.parse

ROOT = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(ROOT, "assets")
PORT = int(os.environ.get("PORT", "8080"))

# URL prefixes that map into assets/ first.
REMAP = {
    "/html5game/fields/": "fields/",
    "/fields/": "fields/",
    "/beta/": "beta/",
    "/icons/": "icons/",
}


def resolve(url_path):
    """Return the file path on disk for a URL path, or None."""
    path = urllib.parse.unquote(url_path.split("?", 1)[0])
    path = posixpath.normpath(path)
    if path.startswith("/"):
        path = path[1:]
    parts = path.split("/")
    if any(p == ".." for p in parts):
        return None
    rel = path.replace("/", os.sep)
    candidates = []
    for prefix, target in REMAP.items():
        if url_path.startswith(prefix):
            sub = urllib.parse.unquote(url_path[len(prefix):].split("?", 1)[0])
            candidates.append(os.path.join(ASSETS, target.replace("/", os.sep), sub.replace("/", os.sep)))
    candidates.append(os.path.join(ROOT, rel))
    candidates.append(os.path.join(ASSETS, rel))
    for c in candidates:
        full = os.path.abspath(c)
        if not (full == ROOT or full.startswith(ROOT + os.sep)):
            continue
        if os.path.isfile(full):
            return full
    return None


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def translate_path(self, path):
        found = resolve(path)
        if found:
            # SimpleHTTPRequestHandler expects a path relative to directory.
            return found
        return super().translate_path(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def log_message(self, fmt, *args):
        super().log_message(fmt, *args)


if __name__ == "__main__":
    os.chdir(ROOT)
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    with http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler) as httpd:
        print("Serving %s on http://127.0.0.1:%d/" % (ROOT, PORT))
        httpd.serve_forever()
