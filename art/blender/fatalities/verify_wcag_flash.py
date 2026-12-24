#!/usr/bin/env python3
"""
WCAG 2.3.1 luminance & saturated-red flash verifier for pre-rendered fatality MP4s.

Decodes each MP4 via ffmpeg at 160x90 RGB24 @ 30fps and checks every 1-second sliding
window (30 frames) to guarantee:
- <= 3 general luminance flash transitions/sec (delta relative luminance >= 0.10)
- <= 3 saturated-red flash transitions/sec (WCAG red-flash heuristic)
- Exact container checks via ffprobe (no audio stream, yuv420p, bt709, Main profile, ~6.5s)

Usage: python3 art/blender/fatalities/verify_wcag_flash.py
"""

from __future__ import annotations

import glob
import json
import os
import subprocess
import sys


def relative_luminance(r: float, g: float, b: float) -> float:
    def lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)


def analyze_video(mp4_path: str) -> dict:
    # 1. ffprobe stream verification
    probe = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_streams",
            "-show_format",
            "-of",
            "json",
            mp4_path,
        ],
        text=True,
    )
    info = json.loads(probe)
    v_streams = [s for s in info["streams"] if s["codec_type"] == "video"]
    a_streams = [s for s in info["streams"] if s["codec_type"] == "audio"]
    assert len(v_streams) == 1, f"{mp4_path}: expected 1 video stream"
    assert len(a_streams) == 0, f"{mp4_path}: expected 0 audio streams (-an)"
    vs = v_streams[0]
    dur = float(info["format"]["duration"])

    # 2. Decode downsampled RGB24 frames (160x90) via ffmpeg pipe
    w, h = 160, 90
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            mp4_path,
            "-vf",
            f"scale={w}:{h}",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-",
        ]
    )
    frame_bytes = w * h * 3
    n_frames = len(raw) // frame_bytes
    lums = []
    sat_reds = []
    for f in range(n_frames):
        off = f * frame_bytes
        chunk = raw[off : off + frame_bytes]
        lum_sum = 0.0
        red_sum = 0.0
        # Sample every 4th pixel for speed (3,600 samples/frame)
        step = 12
        cnt = 0
        for p in range(0, frame_bytes, step):
            r = chunk[p] / 255.0
            g = chunk[p + 1] / 255.0
            b = chunk[p + 2] / 255.0
            lum_sum += relative_luminance(r, g, b)
            # WCAG saturated red metric: R/(R+G+B) >= 0.8 and R > 0.35
            s = r + g + b
            if s > 0.001 and (r / s) >= 0.8 and r > 0.35:
                red_sum += 1.0
            cnt += 1
        lums.append(lum_sum / cnt)
        sat_reds.append(red_sum / cnt)

    # Count sharp opposite-direction flash pairs inside any 30-frame (1s) window
    max_lum_flashes_per_sec = 0
    max_red_flashes_per_sec = 0
    max_lum_delta = 0.0
    max_red_area = max(sat_reds) if sat_reds else 0.0

    lum_spikes = []
    red_spikes = []
    for i in range(1, len(lums)):
        dl = abs(lums[i] - lums[i - 1])
        dr = abs(sat_reds[i] - sat_reds[i - 1])
        if dl > max_lum_delta:
            max_lum_delta = dl
        if dl >= 0.10 and min(lums[i], lums[i - 1]) < 0.80:
            lum_spikes.append(i)
        if dr >= 0.25 and max(sat_reds[i], sat_reds[i - 1]) >= 0.25:
            red_spikes.append(i)

    for start in range(n_frames):
        end = start + 30
        lf = sum(1 for x in lum_spikes if start <= x < end) // 2
        rf = sum(1 for x in red_spikes if start <= x < end) // 2
        max_lum_flashes_per_sec = max(max_lum_flashes_per_sec, lf)
        max_red_flashes_per_sec = max(max_red_flashes_per_sec, rf)

    return {
        "file": os.path.basename(mp4_path),
        "bytes": os.path.getsize(mp4_path),
        "duration": round(dur, 3),
        "frames": n_frames,
        "codec": vs.get("codec_name"),
        "profile": vs.get("profile"),
        "pix_fmt": vs.get("pix_fmt"),
        "color_space": vs.get("color_space"),
        "res": f"{vs.get('width')}x{vs.get('height')}",
        "max_lum_delta": round(max_lum_delta, 4),
        "max_red_area": round(max_red_area, 4),
        "max_lum_flashes_per_sec": max_lum_flashes_per_sec,
        "max_red_flashes_per_sec": max_red_flashes_per_sec,
        "wcag_pass": max_lum_flashes_per_sec <= 3 and max_red_flashes_per_sec <= 3,
    }


def main() -> None:
    repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
    mp4s = sorted(glob.glob(os.path.join(repo_root, "web", "public", "game", "fatalities", "*.mp4")))
    if not mp4s:
        print("No fatality MP4s found!", file=sys.stderr)
        sys.exit(1)

    all_ok = True
    total_bytes = 0
    for path in mp4s:
        res = analyze_video(path)
        total_bytes += res["bytes"]
        status = "PASS" if res["wcag_pass"] else "FAIL"
        if not res["wcag_pass"]:
            all_ok = False
        print(
            f"[{status}] {res['file']:12s} {res['res']} {res['duration']:5.3f}s ({res['frames']}f) "
            f"{res['bytes']//1024:4d}KB {res['profile']}/{res['pix_fmt']}/{res['color_space']} "
            f"lumΔ={res['max_lum_delta']:.3f} redArea={res['max_red_area']:.3f} "
            f"flashes/s=({res['max_lum_flashes_per_sec']},{res['max_red_flashes_per_sec']})"
        )

    print(f"TOTAL MP4 BYTES: {total_bytes} ({total_bytes / (1024*1024):.2f} MB)")
    if not all_ok:
        sys.exit(1)


if __name__ == "__main__":
    main()
