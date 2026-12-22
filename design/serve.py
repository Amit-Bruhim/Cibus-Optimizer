"""Preview server for the design mockups, with browser caching turned off.

python -m http.server sends no Cache-Control header, so browsers cache files heuristically
and can mix an old mock.js with a new HTML page. This server sends Cache-Control: no-store
on every response, so a normal reload or a fresh visit always gets the current files.

Usage (from the design folder):  python serve.py [port]     default port 8765
"""

import functools
import http.server
import pathlib
import sys


class NoStoreHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    root = pathlib.Path(__file__).resolve().parent
    handler = functools.partial(NoStoreHandler, directory=str(root))
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as server:
        print(f"Serving {root} at http://127.0.0.1:{port}/ (no-store)")
        server.serve_forever()


if __name__ == "__main__":
    main()
