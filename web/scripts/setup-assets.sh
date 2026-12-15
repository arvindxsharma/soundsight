#!/usr/bin/env bash
# Copies the MediaPipe WASM runtime and downloads the pretrained YAMNet models
# into public/ so the app works fully offline once loaded.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p public/mediapipe public/models
cp node_modules/@mediapipe/tasks-audio/wasm/* public/mediapipe/
base=https://storage.googleapis.com/mediapipe-models
[ -f public/models/yamnet.tflite ] || curl -fsSL -o public/models/yamnet.tflite \
  "$base/audio_classifier/yamnet/float32/1/yamnet.tflite"
echo "assets ready"
