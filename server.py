"""
AquaScout PWA Server
Lightweight zero-dependency HTTP server for Railway and local development.
"""

import http.server
import mimetypes
import os
import socketserver
from pathlib import Path

PORT = int(os.environ.get("PORT", "8080"))
PUBLIC_DIR = Path(__file__).parent / "public"

mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("application/manifest+json", ".json")
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("image/svg+xml", ".svg")


class AquaScoutHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PUBLIC_DIR), **kwargs)

    def do_GET(self):
        if self.path == "/health":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"status":"ok","app":"AquaScout","auv":"Aqua Kinza"}')
            return
        super().do_GET()

    def end_headers(self):
        # Always revalidate HTML, CSS, JS, and Service Worker so updates show immediately
        clean_path = self.path.split("?", 1)[0]
        if clean_path == "/sw.js":
            self.send_header("Cache-Control", "no-cache")
            self.send_header("Service-Worker-Allowed", "/")
        elif clean_path in ("/", "") or clean_path.endswith((".html", ".css", ".js", ".json")):
            self.send_header("Cache-Control", "no-cache, must-revalidate")
        else:
            self.send_header("Cache-Control", "public, max-age=3600")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, format, *args):
        print(f"[AquaScout] {self.address_string()} - {format % args}")


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    with ReusableTCPServer(("0.0.0.0", PORT), AquaScoutHandler) as httpd:
        print(f"AquaScout PWA running at http://0.0.0.0:{PORT}")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down AquaScout server.")
