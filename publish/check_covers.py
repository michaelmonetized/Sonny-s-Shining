#!/usr/bin/env python3
"""
Local verification for the Sonny's Shining KDP covers + EPUB (no CI; run by hand).

    uv run -q --with typst==0.15.2 --with pypdf==7.3.1 --with pillow==13.0.0 --with numpy==2.5.5 --with scipy==1.18.1 \
        python3 publish/check_covers.py       (run after publish/build_covers.py; reads its publish/_work/ twins)

Needs: poppler (pdfinfo, pdffonts, pdfimages, pdftotext, pdftoppm), ghostscript (gs), Java 11+ and the
W3C EPUBCheck 5.4.0 jar (default ~/.cache/sonny-tools/epubcheck-5.4.0/epubcheck.jar, or $EPUBCHECK_JAR;
Java from $JAVA or /opt/homebrew/opt/openjdk/bin/java). Exits non-zero on the first failed check.
"""

from __future__ import annotations

import hashlib
import io
import os
import re
import subprocess
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image
from pypdf import PdfReader

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_covers as bc  # noqa: E402  (geometry constants only; importing does not build anything)

PUBLISH = bc.PUBLISH
EBOOK = PUBLISH / "sonnys-shining-ebook-cover.jpg"
EPUB = PUBLISH / "sonnys-shining.epub"
INTERIOR = PUBLISH / "sonnys-shining-6x9-interior.pdf"
ALLOWED_FONTS = ("LondrinaSolid-Black", "OldStandardTT-Regular", "OldStandardTT-Bold", "OldStandardTT-Italic")
JAVA = os.environ.get("JAVA", "/opt/homebrew/opt/openjdk/bin/java")
EPUBCHECK = os.environ.get("EPUBCHECK_JAR", str(Path.home() / ".cache/sonny-tools/epubcheck-5.4.0/epubcheck.jar"))

failures: list[str] = []


def ok(cond: bool, msg: str) -> None:
    print(("  PASS  " if cond else "  FAIL  ") + msg)
    if not cond:
        failures.append(msg)


def run(cmd: list[str]) -> str:
    r = subprocess.run(cmd, capture_output=True, text=True)
    return r.stdout + r.stderr


def check_ebook() -> None:
    print("eBook cover:", EBOOK.name)
    im = Image.open(EBOOK)
    ok(im.format == "JPEG", f"format JPEG ({im.format})")
    ok(im.size == (1600, 2560), f"1600x2560 px ({im.size[0]}x{im.size[1]})")
    ok(im.mode == "RGB", f"RGB ({im.mode})")
    dpi = tuple(round(float(v)) for v in im.info.get("dpi", (0, 0)))
    ok(dpi == (300, 300), f"300 DPI ({dpi})")
    ok(bool(im.info.get("icc_profile")), "sRGB ICC profile embedded")
    ok(not im.info.get("progressive") and not im.info.get("progression"), "baseline (non-progressive) JPEG")
    ok(EBOOK.stat().st_size < 5_000_000, f"size {EBOOK.stat().st_size:,} B (< 5 MB; KDP max 50 MB)")


def word_boxes(pdf: Path) -> list[tuple[float, float, float, float, str]]:
    html = run(["pdftotext", "-bbox", str(pdf), "-"])
    return [(float(a), float(b), float(c), float(d), w) for a, b, c, d, w in
            re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>', html)]


def check_wrap(stock: str) -> None:
    g = bc.wrap_geometry(stock)
    pdf = PUBLISH / f"sonnys-shining-paperback-cover-{stock}.pdf"
    print(f"Paperback {stock}: {pdf.name}  (expect {g['width']:.3f} x {g['height']:.3f} in, spine {g['spine']:.3f} in)")
    W, H = g["width"] * 72, g["height"] * 72
    info = run(["pdfinfo", "-box", str(pdf)])
    ok(re.search(r"^Pages:\s+1$", info, re.M) is not None, "single page")
    m = re.search(r"MediaBox:\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)", info)
    mb = tuple(float(v) for v in m.groups()) if m else (0, 0, 0, 0)
    ok(abs(mb[2] - W) < 0.02 and abs(mb[3] - H) < 0.02, f"MediaBox {mb[2]:.3f} x {mb[3]:.3f} pt == {W:.3f} x {H:.3f} pt")
    t = re.search(r"TrimBox:\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)", info)
    tb = tuple(float(v) for v in t.groups()) if t else (0, 0, 0, 0)
    ok(abs(tb[0] - 9) < 0.01 and abs(tb[1] - 9) < 0.01 and abs(tb[2] - (W - 9)) < 0.02 and abs(tb[3] - (H - 9)) < 0.02,
       f"TrimBox inset 0.125 in ({tb})")

    fonts = run(["pdffonts", str(pdf)]).splitlines()[2:]
    names = [ln.split()[0].split("+")[-1] for ln in fonts if ln.strip()]
    ok(bool(names) and all(" yes " in ln for ln in fonts if ln.strip()), f"all fonts embedded ({', '.join(names)})")
    ok(all(n in ALLOWED_FONTS for n in names), "only committed OFL fonts (no Typst fallback fonts)")

    imgs = [ln.split() for ln in run(["pdfimages", "-list", str(pdf)]).splitlines()[2:] if ln.strip()]
    ok(len(imgs) == 1, f"exactly one (flattened) raster image ({len(imgs)})")
    for row in imgs:
        # page num type width height color comp bpc enc interp object ID x-ppi y-ppi size ratio
        ok(row[2] == "image" and row[5] in ("rgb", "icc"), f"image type/color: {row[2]} {row[5]}")
        ok(int(row[12]) >= 300 and int(row[13]) >= 300, f"effective resolution {row[12]}x{row[13]} ppi (>= 300)")
    raw = pdf.read_bytes()
    reader = PdfReader(io.BytesIO(raw))
    ok(b"/SMask" not in raw, "no soft masks / transparency groups (/SMask)")
    alpha_ok = True
    res = reader.pages[0].get("/Resources", {})
    for gs in (res.get("/ExtGState", {}) or {}).values():
        gs = gs.get_object()
        for k in ("/CA", "/ca"):
            if k in gs and float(gs[k]) < 1:
                alpha_ok = False
    ok(alpha_ok, "no constant alpha < 1 (/CA, /ca)")

    gs_out = run(["gs", "-q", "-dNOPAUSE", "-dBATCH", "-dSAFER", "-sDEVICE=nullpage", str(pdf)])
    ok(not re.search(r"error|warning", gs_out, re.I), "Ghostscript renders without errors/warnings")

    # Text placement on actual glyph ink: render the build's text-only twin (identical Typst layout, no art) and
    # require every inked pixel inside the 0.25-in safe area of its panel -- nothing on the spine or barcode box.
    words = word_boxes(pdf)
    ok(len(words) > 50, f"live text present ({len(words)} words)")
    r = 100
    stem = bc.WORK / f"chk-text-{stock}"
    run(["pdftoppm", "-r", str(r), "-png", "-singlefile", str(bc.WORK / f"text-only-{stock}.pdf"), str(stem)])
    ink = np.asarray(Image.open(f"{stem}.png").convert("RGB")).min(axis=2) < 240
    run(["pdftoppm", "-r", str(r), "-png", "-singlefile", str(pdf), str(bc.WORK / f"chk-{stock}")])
    page = np.asarray(Image.open(bc.WORK / f"chk-{stock}.png").convert("RGB")).astype(np.int16)
    P = lambda v: int(round(v * r))
    safe = bc.BLEED + 0.25
    allowed = np.zeros_like(ink)
    allowed[P(safe):P(g["height"] - safe), P(safe):P(g["fold_l"] - 0.25)] = True
    allowed[P(safe):P(g["height"] - safe), P(g["fold_r"] + 0.25):P(g["width"] - safe)] = True
    bx0, by0, bx1, by1 = g["barcode"]
    allowed[P(by0) - 2:P(by1) + 2, P(bx0) - 2:P(bx1) + 2] = False
    stray = int((ink & ~ndimage_dilate(allowed)).sum())
    ok(ink.sum() > 1000 and stray == 0, f"text ink inside safe areas, none on spine/barcode ({stray} stray px of {int(ink.sum())})")
    txt = run(["pdftotext", str(pdf), "-"])
    ok("SONNY\u2019S" in txt and "SHINING" in txt and bc.AUTHOR.upper() in txt, "front shows SONNY\u2019S SHINING + MICHAEL HURLEY")

    # Barcode zone must be blank in the rendered page (flat ground colour, no ink)
    zone = page[P(by0) + 2:P(by1) - 2, P(bx0) + 2:P(bx1) - 2]
    sd = float(zone.reshape(-1, 3).std(axis=0).max())
    ok(zone.size > 0 and sd < 2.5, f"barcode zone ({bx1 - bx0:.2f} x {by1 - by0:.2f} in) blank (max channel std {sd:.2f})")


def ndimage_dilate(m: np.ndarray, px: int = 1) -> np.ndarray:
    out = m.copy()
    for dy in range(-px, px + 1):
        for dx in range(-px, px + 1):
            out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out


def check_epub() -> None:
    print("EPUB:", EPUB.name)
    with zipfile.ZipFile(EPUB) as z:
        names = z.namelist()
        ok(names[0] == "mimetype" and z.getinfo("mimetype").compress_type == zipfile.ZIP_STORED, "mimetype first + stored")
        ok("OEBPS/images/cover.jpg" in names, "cover image embedded")
        if "OEBPS/images/cover.jpg" in names:
            ok(z.read("OEBPS/images/cover.jpg") == EBOOK.read_bytes(), "embedded cover == sonnys-shining-ebook-cover.jpg")
        opf = z.read("OEBPS/content.opf").decode()
        ok('properties="cover-image"' in opf and '<meta name="cover" content="cover-image"/>' in opf,
           "cover-image manifest property + legacy cover meta")
        ok("cover.xhtml" not in opf, "no HTML cover page in spine (Amazon KPG)")
    ver = run([JAVA, "-jar", EPUBCHECK, "--version"])
    out = run([JAVA, "-jar", EPUBCHECK, str(EPUB)])
    print("    " + "\n    ".join(ln for ln in out.splitlines() if ln.strip()))
    ok("EPUBCheck v5.4.0" in ver and "No errors or warnings detected" in out and "0 fatals / 0 errors / 0 warnings" in out,
       "EPUBCheck 5.4.0: 0 fatals / 0 errors / 0 warnings")


def check_interior_untouched() -> None:
    print("Interior PDF:", INTERIOR.name)
    head = subprocess.run(["git", "-C", str(PUBLISH.parent), "show", f"HEAD:publish/{INTERIOR.name}"], capture_output=True).stdout
    ok(hashlib.sha256(head).hexdigest() == hashlib.sha256(INTERIOR.read_bytes()).hexdigest(), "interior PDF byte-identical to HEAD")


def main() -> None:
    check_ebook()
    for stock in ("cream", "white"):
        check_wrap(stock)
    check_epub()
    check_interior_untouched()
    print(f"\n{'ALL CHECKS PASSED' if not failures else f'{len(failures)} CHECK(S) FAILED'}")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
