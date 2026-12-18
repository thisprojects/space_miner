#!/usr/bin/env python3
"""Serves the prototype like `python3 -m http.server`, but tells the browser never to keep a copy.

The game is many small ES modules. With the plain server a browser may keep an old copy of some
of them and run a mix of old and new code (a page that looks updated but plays as before).
Usage: python3 tools/serve.py [port]    (default 8000, from the project folder)
"""
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    ThreadingHTTPServer(('', port), NoCache).serve_forever()
