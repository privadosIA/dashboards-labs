#!/usr/bin/env bash
# Builds the dashboard, builds the server from a checkout of it (VERITMO_DIR, by default ../veritmo
# next to this repository; only read, the binary goes to a scratch folder), starts `veritmo serve --web-dir` in a
# scratch workdir with stub pipeline binaries, and runs the Playwright suite against it. The built dashboard served by
# the server from a directory IS the system under test.
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO_DIR="$(cd "$APP_DIR/../.." && pwd)"
SERVER_DIR="$(cd "${VERITMO_DIR:-$REPO_DIR/../veritmo}" && pwd)"
DIST="$REPO_DIR/dist/dashboard-full/browser"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/mo-e2e.XXXXXX")"
PORT="${E2E_PORT:-4670}"
trap 'kill "$SERVE_PID" 2>/dev/null || true; rm -rf "$WORK"' EXIT

echo "== building the dashboard (production)"
(cd "$REPO_DIR" && npx ng build dashboard-full >/dev/null)

echo "== building veritmo from $SERVER_DIR"
(cd "$SERVER_DIR" && go build -o "$WORK/veritmo" ./cmd/veritmo)

echo "== stub pipeline binaries"
mkdir -p "$WORK/bin" "$WORK/models" "$WORK/voices" "$WORK/projects"
printf 'fake-model' > "$WORK/models/model.safetensors"
printf 'fake-voice' > "$WORK/voices/voz.onnx"
printf '{}' > "$WORK/voices/voz.onnx.json"
# Sorts after model.safetensors so it never becomes the "first available
# model"; the model-manager scenario deletes it.
printf 'disposable' > "$WORK/models/zz-disposable.safetensors"
# Pony is a catalog model for the anime style: installed, so the styles can be chosen.
printf 'fake-pony' > "$WORK/models/ponyDiffusionV6XL_v6StartWithThisOne.safetensors"
cat > "$WORK/bin/piper" <<'EOS'
#!/bin/sh
cat >/dev/null
echo FAKEWAV
EOS
# One card with plenty of memory, so the suite does not depend on the machine it runs on (a laptop has no NVIDIA GPU
# and the Create page then finds no image model that fits).
cat > "$WORK/bin/nvidia-smi" <<'EOS'
#!/bin/sh
case "$*" in
  *--version*) echo "NVIDIA-SMI stub" ;;
  *) echo "0, NVIDIA GeForce RTX 4090, 24000, 24564" ;;
esac
EOS
cat > "$WORK/bin/ffprobe" <<'EOS'
#!/bin/sh
echo '{"format":{"duration":"2.5"}}'
EOS
cat > "$WORK/bin/sd" <<'EOS'
#!/bin/sh
out=""
prev=""
for a in "$@"; do
  if [ "$prev" = "-o" ]; then out="$a"; fi
  prev="$a"
done
sleep 0.3
echo FAKEPNG > "$out"
EOS
# Music engine stubs: ace-lm writes an enriched request and ace-synth a tiny
# playable WAV next to the request they are given, named after its stem — the
# real programs' contract (req.json -> req0.json -> req0.mp3|wav).
mkdir -p "$WORK/models/music"
for f in acestep-5Hz-lm-1.7B-Q8_0.gguf acestep-v15-turbo-Q8_0.gguf acestep-v15-xl-turbo-Q8_0.gguf Qwen3-Embedding-0.6B-Q8_0.gguf vae-BF16.gguf; do
  printf 'fake-gguf' > "$WORK/models/music/$f"
done
python3 - "$WORK/tiny.wav" <<'EOPY'
import sys, struct
rate, n = 8000, 1600  # 0.2 s of silence, 8-bit mono
data = bytes([128]) * n
hdr = b"RIFF" + struct.pack("<I", 36 + n) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, rate, rate, 1, 8) + b"data" + struct.pack("<I", n)
open(sys.argv[1], "wb").write(hdr + data)
EOPY
# ffmpeg stub: the music pipeline encodes songs with it, and the studio plays them, so an audio
# output gets the tiny playable WAV. The server also prepares with it the picture a run starts from, to check the age of whoever is in it, so a
# picture made from a picture is that picture; anything else (a clip, a contact sheet) is a placeholder.
cat > "$WORK/bin/ffmpeg" <<EOS
#!/bin/sh
in=""
prev=""
for a in "\$@"; do
  if [ "\$prev" = "-i" ]; then in="\$a"; fi
  prev="\$a"
  out="\$a"
done
case "\$out" in
  *.mp3|*.wav) cp "$WORK/tiny.wav" "\$out" ;;
  *.png|*.jpg)
    case "\$in" in
      *.png|*.jpg|*.jpeg) cp "\$in" "\$out" ;;
      *) echo FAKEMEDIA > "\$out" ;;
    esac ;;
  *) echo FAKEMEDIA > "\$out" ;;
esac
EOS
# whisper-cli stub (dictation): writes a fixed sentence as whisper's JSON next to the prefix it is given.
mkdir -p "$WORK/models/whisper"
printf 'fake-whisper' > "$WORK/models/whisper/ggml-large-v3-turbo-q5_0.bin"
cat > "$WORK/bin/whisper-cli" <<'EOS'
#!/bin/sh
prefix=""
prev=""
for a in "$@"; do
  if [ "$prev" = "-of" ]; then prefix="$a"; fi
  prev="$a"
done
cat > "$prefix.json" <<'EOJ'
{"result":{"language":"es"},"transcription":[{"offsets":{"from":0,"to":3000},"text":" una canción triste de piano"}]}
EOJ
EOS
cat > "$WORK/bin/ace-lm" <<EOS
#!/bin/sh
req=""
prev=""
for a in "\$@"; do
  if [ "\$prev" = "--request" ]; then req="\$a"; fi
  prev="\$a"
done
stem="\${req%.json}"
cat > "\${stem}0.json" <<'EOJ'
{"caption":"stub caption","lyrics":"[Verse]\nla la la","bpm":90,"duration":2,"keyscale":"C major","timesignature":"4","vocal_language":"en","seed":1,"lm_seed":1,"audio_codes":"1,2,3"}
EOJ
EOS
cat > "$WORK/bin/ace-synth" <<EOS
#!/bin/sh
req=""
prev=""
for a in "\$@"; do
  if [ "\$prev" = "--request" ]; then req="\$a"; fi
  prev="\$a"
done
stem="\${req%.json}"
ext=mp3
if grep -q wav16 "\$req"; then ext=wav; fi
cp "$WORK/tiny.wav" "\${stem}0.\$ext"
EOS
# The people detector of the age check. The program asks it first and goes to the model that judges the age only for a picture it
# may show somebody in; without it every picture that is not Veritmo's own is refused. This stand-in answers as the real one in what
# the check reads (see fake-vision-service.py) and vouches only for blank pictures, so the check is never off. The server finds the
# service in bin/services and starts it with `dotnet` from the PATH; the weights are the file it asks for in models/video.
mkdir -p "$WORK/bin/services/videovision" "$WORK/models/video" "$WORK/dotnet-path"
: > "$WORK/bin/services/videovision/videovision-service.dll"
printf 'fake-people-detector' > "$WORK/models/video/clip-vit-base-patch32-vision.onnx"
cp "$APP_DIR/e2e/fake-vision-service.py" "$WORK/bin/fake-vision-service.py"
printf '#!/bin/sh\nexec python3 "%s/bin/fake-vision-service.py"\n' "$WORK" > "$WORK/dotnet-path/dotnet"
chmod +x "$WORK/dotnet-path/dotnet"
# The same result with and without Blender on the machine: this one, first on the PATH, is the one the server finds, and it does not run.
printf '#!/bin/sh\nexit 1\n' > "$WORK/dotnet-path/blender"
chmod +x "$WORK/dotnet-path/blender"
export PATH="$WORK/dotnet-path:$PATH"
chmod +x "$WORK/bin/"*

# The servers keep their settings (the Ollama address) under XDG_CONFIG_HOME: use the
# scratch dir, never the real user's.
export XDG_CONFIG_HOME="$WORK/config"
# Never the Ollama of the machine: whoever runs this may have one with models that see, and then the age check finds its judge and lets through what
# the suite expects it to refuse. Both servers are pointed at a stand-in (see fake-ollama.py) on a port of the suite.
OLLAMA_PORT="${E2E_OLLAMA_PORT:-4672}"
export OLLAMA_HOST="http://127.0.0.1:$OLLAMA_PORT"
export E2E_OLLAMA_URL="$OLLAMA_HOST"
cp "$APP_DIR/e2e/fake-ollama.py" "$WORK/bin/fake-ollama.py"
python3 "$WORK/bin/fake-ollama.py" "$OLLAMA_PORT" &
OLLAMA_PID=$!
trap 'kill "$OLLAMA_PID" 2>/dev/null || true; rm -rf "$WORK"' EXIT
for i in $(seq 1 30); do
  sleep 0.2
  if curl -sf "$OLLAMA_HOST/api/version" >/dev/null 2>&1; then break; fi
done
kill -0 "$OLLAMA_PID" 2>/dev/null || { echo "the Ollama stand-in died (port $OLLAMA_PORT busy?)"; exit 1; }
curl -sf "$OLLAMA_HOST/api/version" | grep -q 0.0.0-e2e || { echo "port $OLLAMA_PORT is not the Ollama stand-in"; exit 1; }
# The same for the database (a SQLite file under the workdir) and the files the server keeps under the home directory: nothing of the person who
# runs this is read or written. The server does not start on a database with migrations pending, so each one is migrated first.
unset VERITMO_DB_DRIVER MO_DB_DRIVER
mkdir -p "$WORK/home"
migrate() { (cd "$1" && HOME="$WORK/home" XDG_CACHE_HOME="$WORK/cache" "$WORK/veritmo" data migrate >/dev/null); }
migrate "$WORK"
echo "== starting veritmo serve --web-dir on 127.0.0.1:$PORT"
(cd "$WORK" && HOME="$WORK/home" XDG_CACHE_HOME="$WORK/cache" exec ./veritmo serve --addr "127.0.0.1:$PORT" --web-dir "$DIST") &
SERVE_PID=$!
trap 'kill "$SERVE_PID" "$OLLAMA_PID" 2>/dev/null || true; rm -rf "$WORK"' EXIT
for i in $(seq 1 30); do
  sleep 0.3
  if curl -sf "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then break; fi
done
curl -sf "http://127.0.0.1:$PORT/api/health" >/dev/null
kill -0 "$SERVE_PID" 2>/dev/null || { echo "serve died (port busy?)"; exit 1; }
curl -s "http://127.0.0.1:$PORT/" | grep -q app-root || { echo "the dashboard is not served at / (--web-dir)"; exit 1; }

# Second server: the REMOTE one. Token-protected, allows the first
# server's origin (which serves the UI) via CORS, own workdir and history.
REMOTE_PORT="${E2E_REMOTE_PORT:-4671}"
REMOTE_TOKEN="e2e-remote-token"
mkdir -p "$WORK/remote/projects"
ln -s "$WORK/bin" "$WORK/remote/bin"
ln -s "$WORK/models" "$WORK/remote/models"
ln -s "$WORK/voices" "$WORK/remote/voices"
echo "== starting REMOTE veritmo serve on 127.0.0.1:$REMOTE_PORT (token + CORS)"
migrate "$WORK/remote"
(cd "$WORK/remote" && HOME="$WORK/home" XDG_CACHE_HOME="$WORK/cache" exec ../veritmo serve --addr "127.0.0.1:$REMOTE_PORT" --token "$REMOTE_TOKEN" --cors-origin "http://127.0.0.1:$PORT") &
REMOTE_PID=$!
trap 'kill "$SERVE_PID" "$REMOTE_PID" "$OLLAMA_PID" 2>/dev/null || true; rm -rf "$WORK"' EXIT
for i in $(seq 1 30); do
  sleep 0.3
  if curl -sf "http://127.0.0.1:$REMOTE_PORT/api/health" >/dev/null 2>&1; then break; fi
done
curl -sf "http://127.0.0.1:$REMOTE_PORT/api/health" >/dev/null
[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$REMOTE_PORT/api/projects")" = 401 ] || { echo "remote API is not token-protected"; exit 1; }

echo "== running Playwright"
cd "$REPO_DIR"
E2E_BASE_URL="http://127.0.0.1:$PORT" E2E_REMOTE_URL="http://127.0.0.1:$REMOTE_PORT" E2E_REMOTE_TOKEN="$REMOTE_TOKEN" npx playwright test -c apps/dashboard-full/playwright.config.ts "$@"
