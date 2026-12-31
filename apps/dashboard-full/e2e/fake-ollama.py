#!/usr/bin/env python3
"""Stands in for Ollama in the e2e, so that the suite never reaches the one of the machine that runs it.

It answers like Ollama only in what the server asks to know what is there: one installed model that reads and writes text and
sees no pictures. With no model that sees there is nobody to judge an age, which the age check of the suite relies on: a picture
the people detector does not call blank is refused. It writes nothing: a chat gets an error.
"""
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MODEL = "qwen3:8b"


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def answer(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/api/tags":
            self.answer(200, {"models": [{"name": MODEL, "model": MODEL, "size": 5000000000, "digest": "e2e"}]})
        elif self.path == "/api/version":
            self.answer(200, {"version": "0.0.0-e2e"})
        elif self.path == "/api/ps":
            self.answer(200, {"models": []})
        else:
            self.answer(404, {"error": "not part of the e2e"})

    def do_POST(self):
        self.rfile.read(int(self.headers.get("Content-Length") or 0))
        if self.path == "/api/show":
            self.answer(200, {"capabilities": ["completion", "tools"]})
        else:
            self.answer(404, {"error": "the e2e has no model to answer"})


ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), Handler).serve_forever()
