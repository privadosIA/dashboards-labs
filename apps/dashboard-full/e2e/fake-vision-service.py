#!/usr/bin/env python3
"""Stands in for the Video vision .NET service in the e2e, only for the people detector the age check asks first.

It answers like the real one in what the age check reads: GET /health says it is up, and POST /people gives each picture of
`frames_dir` a score from 0 to 1 for how likely it shows a person, with the detector's version. It never switches the check off:
a picture it cannot tell is blank (anything but a PNG whose pixels are all one colour) gets 1, which sends it to the model that
judges the age, exactly as a picture with somebody in it does. The 1x1 pictures of the suite are blank, so the real detector
would also say nobody for them.
"""
import json
import os
import struct
import sys
import zlib
from http.server import BaseHTTPRequestHandler, HTTPServer

VERSION = "clip-b32-people-1"  # videovision.PeopleVersion


def blank_png(path):
    """True when the file is a PNG with every pixel the same (only read when it can be told for sure)."""
    try:
        data = open(path, "rb").read()
        if data[:8] != b"\x89PNG\r\n\x1a\n":
            return False
        pos, idat, header = 8, b"", None
        while pos < len(data):
            (length,) = struct.unpack(">I", data[pos : pos + 4])
            kind, body = data[pos + 4 : pos + 8], data[pos + 8 : pos + 8 + length]
            if kind == b"IHDR":
                header = struct.unpack(">IIBBBBB", body)
            elif kind == b"IDAT":
                idat += body
            pos += 12 + length
        width, height, depth, color, _, _, interlace = header
        channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[color]
        if depth != 8 or interlace != 0:
            return False
        raw = zlib.decompress(idat)
        stride = width * channels
        rows, previous = [], bytes(stride)
        for y in range(height):
            kind, line = raw[y * (stride + 1)], bytearray(raw[y * (stride + 1) + 1 : (y + 1) * (stride + 1)])
            for i in range(stride):
                a = line[i - channels] if i >= channels else 0
                b = previous[i]
                c = previous[i - channels] if i >= channels else 0
                if kind == 1:
                    line[i] = (line[i] + a) & 255
                elif kind == 2:
                    line[i] = (line[i] + b) & 255
                elif kind == 3:
                    line[i] = (line[i] + ((a + b) >> 1)) & 255
                elif kind == 4:
                    p = a + b - c
                    pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                    line[i] = (line[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
                elif kind != 0:
                    return False
            previous = bytes(line)
            rows.append(previous)
        pixels = {row[x : x + channels] for row in rows for x in range(0, stride, channels)}
        return len(pixels) == 1
    except Exception:
        return False


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, body):
        data = json.dumps(body).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.reply({"ready": True})

    def do_POST(self):
        request = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        frames = request.get("frames_dir", "")
        names = sorted(os.listdir(frames)) if os.path.isdir(frames) else []
        scores = [{"name": n, "score": 0.0 if blank_png(os.path.join(frames, n)) else 1.0} for n in names]
        self.reply({"version": VERSION, "frames": scores})


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", int(os.environ["VIDEOVISION_PORT"])), Handler).serve_forever()
