"""Receive the 3D export from plan3d.html and save it for Blender (local only).

Usage:  python3 bake/receive_export.py
        then open http://localhost:8765/plan3d.html?export-bake  (with a local web server on the repo)
Saves:  bake/src/flat_src.glb   (bake/src/ is git-ignored)
Stops by itself after one export.
"""
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

OUT = Path(__file__).parent / "src"
NAMES = {"/flat_src.glb"}


class Handler(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()

    def do_POST(self):
        if self.path not in NAMES:
            self.send_response(404); self._cors(); self.end_headers(); return
        n = int(self.headers.get("Content-Length", 0))
        data = self.rfile.read(n)
        OUT.mkdir(exist_ok=True)
        (OUT / self.path.lstrip("/")).write_bytes(data)
        self.send_response(200); self._cors(); self.end_headers(); self.wfile.write(b"ok")
        print(f"saved {OUT / self.path.lstrip('/')} ({len(data) / 1e6:.1f} MB)", flush=True)
        self.server.done = True


srv = HTTPServer(("127.0.0.1", 8766), Handler)
srv.done = False
print("waiting for the export on http://127.0.0.1:8766 …", flush=True)
while not srv.done:
    srv.handle_request()
