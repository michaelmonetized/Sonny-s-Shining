#!/usr/bin/env bash
# Renders and encodes all 8 Sonny's Shining boss fatality cinematics via Blender 5.1.2 EEVEE (Apple M1 Pro GPU) + FFmpeg.
# Chunked & resumable: runs a fresh Blender process per CHUNK_SIZE frames (default 12 at 1080p) so Asahi Mesa/EEVEE
# releases GPU/GEM buffers cleanly between chunks without swap-thrashing on 15 GB RAM.
# Validates PNG IEND trailers and build-input stamps so interrupted/changed runs never mix stale/truncated frames,
# and NEVER deletes finished PNGs until the MP4 + opening-frame WebP poster are verified.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
BLENDER="${BLENDER_BIN:-$HOME/.local/bin/blender}"
OUT_WEB="$REPO_ROOT/web/public/game/fatalities"
BUILD_DIR="$SCRIPT_DIR/_build"
WIDTH="${WIDTH:-1920}"
HEIGHT="${HEIGHT:-1080}"
SAMPLES="${SAMPLES:-32}"
CHUNK_SIZE="${CHUNK_SIZE:-16}"
FORCE_RERENDER="${FORCE_RERENDER:-0}"

VALID_BOSSES=(bertie charlie desi tippi bessie harry ivy kewpie)

if [ "$#" -gt 0 ]; then
  BOSSES=("$@")
else
  BOSSES=("${VALID_BOSSES[@]}")
fi

is_valid_boss() {
  local cand="$1" b
  for b in "${VALID_BOSSES[@]}"; do
    [ "$b" = "$cand" ] && return 0
  done
  return 1
}

for boss in "${BOSSES[@]}"; do
  if ! is_valid_boss "$boss"; then
    echo "ERROR: unknown boss '$boss' (expected one of: ${VALID_BOSSES[*]})" >&2
    exit 1
  fi
done

mkdir -p "$OUT_WEB" "$BUILD_DIR"

TMP_FILES=()
cleanup_tmp() {
  local f
  for f in "${TMP_FILES[@]}"; do
    [ -n "$f" ] && rm -f "$f"
  done
}
trap cleanup_tmp EXIT

# 1. Refresh timeline manifest & procedural 1930s UV textures from TypeScript single source of truth
if [ "${SKIP_PREP:-0}" != "1" ]; then
  (cd "$REPO_ROOT/web" && bun scripts/export-fatality-timeline.ts && bun scripts/generate-fatality-textures.ts)
fi

TOTAL_FRAMES="${TOTAL_FRAMES:-$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["renderFrames"])' "$SCRIPT_DIR/timeline.json")}"

# Shot-cut timestamps for exact IDR keyframe alignment (prevents compression blur across hard cuts!)
CUT_TIMESTAMPS="$(python3 - "$SCRIPT_DIR/timeline.json" <<'PY'
import json, sys
m = json.load(open(sys.argv[1]))
cuts = [f"{s['startSf']/60.0:.3f}" for s in m["shots"]]
print(",".join(cuts))
PY
)"

# Compute build-input stamp so stale cached frames from older scripts/settings are never mixed across chunks
BUILD_STAMP="$(python3 - "$SCRIPT_DIR" "$BUILD_DIR/textures" "$WIDTH" "$HEIGHT" "$SAMPLES" "$TOTAL_FRAMES" <<'PY'
import glob, hashlib, os, sys
script_dir, tex_dir, w, h, samples, total_frames = sys.argv[1:7]
hasher = hashlib.sha256()
hasher.update(f"{w}x{h}:s={samples}:f={total_frames}".encode())
paths = sorted(glob.glob(os.path.join(script_dir, "*.py")))
paths.append(os.path.join(script_dir, "timeline.json"))
paths.extend(sorted(glob.glob(os.path.join(tex_dir, "*.png"))))
for p in paths:
    if os.path.isfile(p):
        hasher.update(os.path.basename(p).encode())
        with open(p, "rb") as fh:
            hasher.update(fh.read())
print(hasher.hexdigest()[:24])
PY
)"

verify_mp4() {
  local mp4_path="$1"
  [ -s "$mp4_path" ] || return 1
  python3 - "$mp4_path" "$TOTAL_FRAMES" "$WIDTH" "$HEIGHT" <<'PY'
import json, subprocess, sys
mp4, expected, w, h = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
probe = subprocess.check_output(
    ["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", mp4],
    text=True,
)
info = json.loads(probe)
v = [s for s in info.get("streams", []) if s.get("codec_type") == "video"]
a = [s for s in info.get("streams", []) if s.get("codec_type") == "audio"]
if len(v) != 1 or len(a) != 0:
    sys.exit(1)
vs = v[0]
nb = int(vs.get("nb_frames") or 0)
dur = float(info.get("format", {}).get("duration") or 0.0)
if (
    vs.get("codec_name") != "h264"
    or vs.get("profile") not in ("High", "Main")
    or vs.get("pix_fmt") != "yuv420p"
    or vs.get("color_space") != "bt709"
    or vs.get("color_transfer") != "bt709"
    or vs.get("color_primaries") != "bt709"
    or vs.get("color_range") != "tv"
    or vs.get("width") != w
    or vs.get("height") != h
):
    sys.exit(1)
if nb != expected or dur < 6.4:
    sys.exit(1)
PY
}

prune_corrupt_pngs() {
  local dir="$1"
  python3 - "$dir" <<'PY'
import glob, os, sys
PNG_SIG = b"\x89PNG\r\n\x1a\n"
PNG_IEND = b"\x00\x00\x00\x00IEND\xaeB`\x82"
for p in glob.glob(os.path.join(sys.argv[1], "frame_*.png")):
    ok = False
    try:
        sz = os.path.getsize(p)
        if sz >= 1024:
            with open(p, "rb") as fh:
                head = fh.read(8)
                fh.seek(-12, os.SEEK_END)
                tail = fh.read(12)
                ok = (head == PNG_SIG and tail == PNG_IEND)
    except OSError:
        ok = False
    if not ok:
        try:
            os.remove(p)
        except OSError:
            pass
PY
}

chunk_complete() {
  local dir="$1" start="$2" end="$3"
  python3 - "$dir" "$start" "$end" <<'PY'
import os, sys
PNG_SIG = b"\x89PNG\r\n\x1a\n"
PNG_IEND = b"\x00\x00\x00\x00IEND\xaeB`\x82"
d, s, e = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
for f in range(s, e + 1):
    p = os.path.join(d, f"frame_{f:04d}.png")
    try:
        if os.path.getsize(p) < 1024:
            sys.exit(1)
        with open(p, "rb") as fh:
            if fh.read(8) != PNG_SIG:
                sys.exit(1)
            fh.seek(-12, os.SEEK_END)
            if fh.read(12) != PNG_IEND:
                sys.exit(1)
    except OSError:
        sys.exit(1)
PY
}

TOTAL_START=$(date +%s)

for boss in "${BOSSES[@]}"; do
  B_START=$(date +%s)
  MP4="$OUT_WEB/${boss}.mp4"
  POSTER="$OUT_WEB/${boss}-poster.webp"
  FRAMES_DIR="$BUILD_DIR/frames/$boss"
  STAMP_FILE="$FRAMES_DIR/.render_stamp"
  LOG_FILE="$BUILD_DIR/${boss}_render.log"

  if [ "$FORCE_RERENDER" != "1" ] && [ -s "$POSTER" ] && [ "$(stat -c%s "$POSTER" 2>/dev/null || echo 0)" -ge 4096 ] && verify_mp4 "$MP4"; then
    SZ_MP4=$(stat -c%s "$MP4")
    SZ_POSTER=$(stat -c%s "$POSTER")
    echo "=== [$boss] Already encoded & verified, skipping | mp4=$((SZ_MP4/1024))KB | poster=$((SZ_POSTER/1024))KB ==="
    continue
  fi

  if [ "$FORCE_RERENDER" = "1" ]; then
    rm -rf "$FRAMES_DIR" "$LOG_FILE"
  elif [ -d "$FRAMES_DIR" ] && [ -f "$STAMP_FILE" ] && [ "$(cat "$STAMP_FILE" 2>/dev/null || true)" != "$BUILD_STAMP" ]; then
    echo "=== [$boss] Build inputs/settings changed; clearing stale $FRAMES_DIR ==="
    rm -rf "$FRAMES_DIR" "$LOG_FILE"
  fi

  mkdir -p "$FRAMES_DIR"
  printf "%s\n" "$BUILD_STAMP" > "$STAMP_FILE"
  prune_corrupt_pngs "$FRAMES_DIR"

  EXISTING=$(find "$FRAMES_DIR" -maxdepth 1 -name 'frame_*.png' | wc -l)
  echo "=== [$boss] Resumable chunked render: $TOTAL_FRAMES frames @ ${WIDTH}x${HEIGHT} (existing=$EXISTING, chunk=$CHUNK_SIZE, samples=$SAMPLES) ==="

  for (( start=0; start<TOTAL_FRAMES; start+=CHUNK_SIZE )); do
    end=$(( start + CHUNK_SIZE - 1 ))
    if [ "$end" -ge "$TOTAL_FRAMES" ]; then
      end=$(( TOTAL_FRAMES - 1 ))
    fi

    if chunk_complete "$FRAMES_DIR" "$start" "$end"; then
      echo "[$boss] Chunk $(printf '%04d..%04d' "$start" "$end") already complete, skipping"
      continue
    fi

    C_START=$(date +%s)
    if ! "$BLENDER" -b --factory-startup --python-exit-code 1 -P "$SCRIPT_DIR/build_fatality.py" -- \
      --boss "$boss" --render --width "$WIDTH" --height "$HEIGHT" --samples "$SAMPLES" \
      --frame-start "$start" --frame-end "$end" --skip-existing \
      --out-dir "$FRAMES_DIR" \
      >> "$LOG_FILE" 2>&1; then
      echo "ERROR: [$boss] Blender failed on chunk $start..$end" >&2
      tail -n 30 "$LOG_FILE" >&2
      exit 1
    fi

    if ! chunk_complete "$FRAMES_DIR" "$start" "$end"; then
      echo "ERROR: [$boss] chunk $start..$end missing/corrupt frames after Blender exit" >&2
      tail -n 30 "$LOG_FILE" >&2
      exit 1
    fi

    C_ELAPSED=$(( $(date +%s) - C_START ))
    AVAIL_MB=$(awk '/MemAvailable:/ {printf "%d", $2/1024}' /proc/meminfo)
    echo "[$boss] Chunk $(printf '%04d..%04d' "$start" "$end") OK in ${C_ELAPSED}s (MemAvail=${AVAIL_MB}MB)"
  done

  if ! chunk_complete "$FRAMES_DIR" 0 $(( TOTAL_FRAMES - 1 )); then
    FRAME_COUNT=$(find "$FRAMES_DIR" -maxdepth 1 -name 'frame_*.png' | wc -l)
    echo "ERROR: [$boss] expected $TOTAL_FRAMES valid frames, got $FRAME_COUNT" >&2
    exit 1
  fi

  TMP_MP4="${MP4}.tmp.mp4"
  TMP_POSTER="${POSTER}.tmp.webp"
  TMP_FILES+=("$TMP_MP4" "$TMP_POSTER")
  rm -f "$TMP_MP4" "$TMP_POSTER"

  # 2. Encode crisp 1920x1080 H.264 High@L4.1 animation MP4 (mobile-friendly <= ~3.8 MB each, BT.709 VUI tags!)
  ffmpeg -y -hide_banner -loglevel error \
    -framerate 30 -start_number 0 -i "$FRAMES_DIR/frame_%04d.png" \
    -frames:v "$TOTAL_FRAMES" \
    -an \
    -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
    -c:v libx264 -profile:v high -level 4.1 -tune animation -pix_fmt yuv420p \
    -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
    -force_key_frames "$CUT_TIMESTAMPS" \
    -g 60 -keyint_min 15 \
    -preset slow -crf 19 -maxrate 4000k -bufsize 8000k \
    -x264-params "aq-mode=3:aq-strength=0.95:colorprim=bt709:transfer=bt709:colormatrix=bt709" \
    -movflags +faststart \
    "$TMP_MP4"

  # 3. Extract crisp opening-frame WebP poster (frame_0000) scaled neatly to 1280x720 for instant mobile paint
  ffmpeg -y -hide_banner -loglevel error \
    -i "$FRAMES_DIR/frame_0000.png" \
    -vf "scale=1280:720" \
    -c:v libwebp -quality 84 \
    "$TMP_POSTER"

  # 4. Verify encoded outputs BEFORE committing and BEFORE deleting raw PNGs
  if ! verify_mp4 "$TMP_MP4" || [ ! -s "$TMP_POSTER" ] || [ "$(stat -c%s "$TMP_POSTER" 2>/dev/null || echo 0)" -lt 4096 ]; then
    echo "ERROR: [$boss] encoded MP4 or poster failed verification; preserving $FRAMES_DIR" >&2
    rm -f "$TMP_MP4" "$TMP_POSTER"
    exit 1
  fi

  mv -f "$TMP_MP4" "$MP4"
  mv -f "$TMP_POSTER" "$POSTER"

  # 5. Clean up raw PNG frames & per-boss log only after MP4 + poster are verified on disk
  rm -rf "$FRAMES_DIR" "$LOG_FILE"

  B_ELAPSED=$(( $(date +%s) - B_START ))
  SZ_MP4=$(stat -c%s "$MP4")
  SZ_POSTER=$(stat -c%s "$POSTER")
  echo "=== [$boss] DONE in ${B_ELAPSED}s | mp4=$((SZ_MP4/1024))KB | poster=$((SZ_POSTER/1024))KB ==="
done

TOTAL_ELAPSED=$(( $(date +%s) - TOTAL_START ))
echo "=== ALL REQUESTED BOSSES COMPLETE in ${TOTAL_ELAPSED}s ==="
ls -lh "$OUT_WEB"
du -sh "$OUT_WEB"
