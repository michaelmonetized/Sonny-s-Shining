#!/usr/bin/env python3
"""
Reproducible KDP cover build for *Sonny's Shining* (canonical art/reference/ direction).

Outputs (all in publish/):
    sonnys-shining-ebook-cover.jpg            Kindle eBook cover, 1600x2560 px, RGB (sRGB ICC), 300 DPI
    sonnys-shining-paperback-cover-cream.pdf  82-page 6x9 wraparound, cream paper  (12.455" x 9.25", spine 0.205")
    sonnys-shining-paperback-cover-white.pdf  82-page 6x9 wraparound, white paper  (12.435" x 9.25", spine 0.185")
    sonnys-shining.epub                       EPUB rebuilt via build.build_epub() with the eBook cover embedded
                                              (the interior PDF is never touched by this script)

Usage (pinned toolchain):
    uv run -q --with typst==0.15.2 --with pypdf==7.3.1 --with pillow==13.0.0 --with numpy==2.5.5 \
        --with scipy==1.18.1 python3 publish/build_covers.py [--proof] [--no-epub]
    then: ... python3 publish/check_covers.py      (EPUBCheck / poppler / ghostscript / geometry checks)

Art policy (art/reference/ART-DIRECTION.md): every character pixel is lifted unaltered from the canonical
turnaround plates and the Bertie's Bustling Bubbles key art -- uniform downscale only, never upscaled, mirrored,
recolored, or filtered. No sunbursts, gradients, glows, or film grain on figures. The excluded
"Sonny & The Alley Cats" plate is not in the repo and is never referenced.
"""

from __future__ import annotations

import argparse
import io
import math
import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import typst  # typst==0.15.2 wheel bundles the Typst 0.15.1 engine (PDF Creator reads "Typst 0.15.1")
from PIL import Image, ImageCms, ImageDraw, ImageFilter, ImageFont
from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject
from scipy import ndimage

import build as book  # publish/build.py

PUBLISH = Path(__file__).resolve().parent
REPO = PUBLISH.parent
REF = REPO / "art" / "reference"
FONTS = PUBLISH / "fonts"
WORK = PUBLISH / "_work" / "covers"
PROOF = PUBLISH / "_proof"

TITLE = "Sonny\u2019s Shining"
AUTHOR = book.DEFAULT_AUTHOR  # "Michael Hurley" -- matches interior title page + KDP metadata verbatim

DPI = 300
PAGES = 82
TRIM_W, TRIM_H = 6.0, 9.0
BLEED = 0.125
SPINE_PER_PAGE = {"cream": 0.0025, "white": 0.002252}  # KDP B&W paper caliper, inches/page
BARCODE_W, BARCODE_H, BARCODE_INSET = 2.0, 1.2, 0.25    # KDP barcode box, lower right of the back cover
BARCODE_PAD = 0.1                                        # extra flat margin kept around the barcode box
EBOOK_W, EBOOK_H = 1600, 2560

INK = (24, 20, 18)
BURGUNDY = (110, 28, 38)
BURGUNDY_DARK = (74, 16, 24)
CREAM = (247, 238, 214)

DISPLAY_FAMILY, DISPLAY_BLACK = "Londrina Solid", "LondrinaSolid-Black.ttf"
SERIF_FAMILY = "Old Standard TT"
SEED = 1935

def _fixed_srgb_icc() -> bytes:
    """LittleCMS stamps the ICC header with the current time; pin it so builds are byte-reproducible."""
    icc = bytearray(ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes())
    icc[24:36] = bytes([0x07, 0xEA, 0, 12, 0, 7, 0, 0, 0, 0, 0, 0])  # dateTimeNumber 2026-12-07 00:00:00
    icc[84:100] = bytes(16)  # profile ID (MD5) = 0 -> "not computed", valid per ICC.1
    return bytes(icc)


SRGB_ICC = _fixed_srgb_icc()


# ---------------------------------------------------------------------------
# 1. Cutouts lifted from the canonical plates
# ---------------------------------------------------------------------------

@dataclass
class Cut:
    plate: str
    box: tuple[int, int, int, int]                     # crop box, full-res plate px (x0, y0, x1, y1)
    exclude: list[tuple[int, int, int, int]] = field(default_factory=list)  # plate px -> forced background
    seeds: list[tuple[int, int]] = field(default_factory=list)              # plate px inside enclosed parchment gaps
    floor: list[tuple[int, int]] | None = None          # plate-px polyline; below it the painted wood-floor
                                                         # smear is removed (flat contact shadow replaces it)
    min_area: int = 2500                                # drop islands smaller than this (specks, motion ticks)
    area: tuple[float, float] = (0.0, 1.0)              # expected foreground fraction of the crop (leak guard)


CUTS = {
    # Sonny, color turnaround, left bowling pose (ball + "Sonny" script shirt + towel tail)
    "sonny": Cut("sonny-color-turnaround.jpeg", (150, 80, 1790, 1460),
                 exclude=[(70, 40, 580, 270)], floor=[(150, 1012), (1250, 1042), (1450, 1150), (1790, 1160)],
                 area=(0.33, 0.43)),
    # Lucy, left dancing pose (music notes / hearts excluded)
    "lucy": Cut("lucy-turnaround.jpeg", (320, 65, 1470, 1500),
                exclude=[(100, 50, 500, 270), (1175, 160, 1500, 490)], area=(0.30, 0.40)),
    # Bertie, right arms-crossed pose (no props) for the back cover
    "bertie": Cut("bertie-turnaround.jpeg", (1705, 90, 2545, 1450), area=(0.60, 0.72)),
    # Kewpie, right tuxedo pose (cigar) for the back cover
    "kewpie": Cut("kewpie-turnaround.jpeg", (1555, 75, 2650, 1470), area=(0.40, 0.75)),
}

KEYART = "berties-bustling-bubbles-keyart.jpeg"
KEYART_BOX = (472, 0, 2320, 780)  # back bar, HAPPY 1935 neons, clock ~11:47, Bertie mid-throw; above Sonny's ears


def load_plate(name: str) -> Image.Image:
    return Image.open(REF / name).convert("RGB")


def _rect_mask(shape, rects, off) -> np.ndarray:
    h, w = shape
    m = np.zeros((h, w), bool)
    for x0, y0, x1, y1 in rects:
        cx0, cy0, cx1, cy1 = max(0, x0 - off[0]), max(0, y0 - off[1]), min(w, x1 - off[0]), min(h, y1 - off[1])
        if cx1 > cx0 and cy1 > cy0:
            m[cy0:cy1, cx0:cx1] = True
    return m


def extract_cutout(key: str, cut: Cut) -> tuple[Image.Image, float, np.ndarray]:
    """Flood the plate parchment from the crop border; the closed ink outline stops the flood at the figure."""
    img = load_plate(cut.plate).crop(cut.box)
    a = np.asarray(img).astype(np.int16)
    h, w, _ = a.shape
    ring = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    parch = np.median(ring, axis=0)
    dist = np.sqrt(((a - parch) ** 2).sum(axis=2))
    lum = a.mean(axis=2)
    bg_cand = (dist < 42) & (lum > 150)

    floor = np.zeros((h, w), bool)
    if cut.floor:
        px, py = zip(*cut.floor)
        line_y = np.interp(np.arange(w) + cut.box[0], px, py) - cut.box[1]
        floor = np.arange(h)[:, None] > line_y[None, :]
        r, g, b = a[..., 0], a[..., 1], a[..., 2]
        # painted wood smear: tan / olive / caramel / brown, mid luminance, warm (R > B); never ink, oxblood, or cream
        smear = (lum > 85) & (lum < 212) & (r - b > 22) & ~((r > 1.7 * g) & (lum < 120))
        bg_cand |= floor & smear

    force_bg = _rect_mask((h, w), cut.exclude, cut.box)
    lab, _ = ndimage.label(bg_cand | force_bg)
    ids = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])).tolist())
    for sx, sy in cut.seeds:
        ids.add(int(lab[sy - cut.box[1], sx - cut.box[0]]))
    if cut.floor:  # enclosed smear pockets between legs / wood-grain strokes (never the cream shoe toes)
        pl, pn = ndimage.label(bg_cand & floor)
        if pn:
            idx = np.arange(1, pn + 1)
            sizes = ndimage.sum(np.ones_like(pl), pl, index=idx)
            mlum = ndimage.mean(lum, pl, index=idx)
            for i, s, ml in zip(idx, sizes, mlum):
                if s > 400 and ml < 205:
                    ids.update(np.unique(lab[pl == i]).tolist())
    ids.discard(0)
    fg = ~(np.isin(lab, list(ids)) | force_bg)

    if cut.floor:  # strip thin wood-grain ink strokes left hanging off the shoes
        opened = ndimage.binary_opening(fg, structure=np.ones((3, 3)), iterations=4)
        fg = np.where(floor, opened, fg)
    flab, n = ndimage.label(fg)
    if n:
        idx = np.arange(1, n + 1)
        areas = ndimage.sum(fg, flab, index=idx)
        inky = ndimage.mean(lum < 75, flab, index=idx)  # figure parts always carry ink; paper stains don't
        keep = np.zeros(n + 1, bool)
        keep[1:] = (areas >= cut.min_area) & (inky >= 0.03)
        fg = keep[flab]
    fg = ndimage.binary_opening(fg, iterations=1)

    frac = float(fg.mean())
    lo, hi = cut.area
    assert lo <= frac <= hi, f"cutout {key}: foreground fraction {frac:.3f} outside {cut.area} (mask leak?)"
    alpha = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))
    out = img.convert("RGBA")
    out.putalpha(alpha)
    return out.crop(alpha.getbbox()), frac, parch


def cutouts(verbose: bool = True) -> tuple[dict[str, Image.Image], tuple[int, int, int]]:
    WORK.mkdir(parents=True, exist_ok=True)
    res, parches = {}, []
    for key, cut in CUTS.items():
        im, frac, parch = extract_cutout(key, cut)
        im.save(WORK / f"cut-{key}.png")
        res[key] = im
        parches.append(parch)
        if verbose:
            print(f"  cutout {key:7s} {im.width}x{im.height}px  fg={frac:.3f}  plate parchment={tuple(int(v) for v in parch)}")
    ground = tuple(int(round(v)) for v in np.median(np.array(parches), axis=0))
    return res, ground


# ---------------------------------------------------------------------------
# 2. Raster art layer (flattened, opaque RGB, 300 DPI)
# ---------------------------------------------------------------------------

def parchment(w: int, h: int, base_rgb: tuple[int, int, int], seed: int,
              flat_rects: list[tuple[float, float, float, float]] | None = None) -> Image.Image:
    rng = np.random.default_rng(seed)
    base = np.empty((h, w, 3), np.float32)
    base[:] = base_rgb
    lw, lh = max(2, w // 48), max(2, h // 48)
    mott = ndimage.gaussian_filter(rng.normal(0, 1, (lh, lw)).astype(np.float32), 2.0)
    mott = np.asarray(Image.fromarray(mott).resize((w, h), Image.BICUBIC))
    mott = mott / (np.abs(mott).max() + 1e-6)
    base -= mott[..., None] * np.array([6, 7, 9], np.float32)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.maximum(np.abs(xx / w - 0.5) * 2, np.abs(yy / h - 0.5) * 2)
    base -= (np.clip((d - 0.80) / 0.20, 0, 1) ** 2)[..., None] * np.array([12, 15, 20], np.float32)
    base += rng.normal(0, 2.0, (h, w, 1)).astype(np.float32)
    img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
    dr = ImageDraw.Draw(img)
    for _ in range(int(w * h / 9000)):
        x, y = rng.uniform(0, w), rng.uniform(0, h)
        r = float(rng.choice([0.8, 1.2, 1.6, 2.2, 3.0], p=[0.4, 0.3, 0.17, 0.09, 0.04]))
        t = int(rng.uniform(80, 150))
        dr.ellipse([x - r, y - r * rng.uniform(0.6, 1.0), x + r, y + r], fill=(t, t - 10, t - 25))
    for x0, y0, x1, y1 in flat_rects or []:
        img.paste(base_rgb, (int(x0), int(y0), math.ceil(x1), math.ceil(y1)))
    return img


def aa_layer(size: tuple[int, int], draw_fn, ss: int = 3) -> Image.Image:
    big = Image.new("RGBA", (size[0] * ss, size[1] * ss), (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(big), ss)
    return big.resize(size, Image.LANCZOS)


def shade(rgb, k: float) -> tuple[int, int, int]:
    return tuple(int(round(c * k)) for c in rgb)


def framed_window(canvas: Image.Image, rect, keyart: Image.Image, unit: float) -> None:
    """Key-art crop inside a rounded ink-outlined panel with a burgundy inner rule (flat, no effects)."""
    x0, y0, x1, y1 = (int(round(v)) for v in rect)
    w, h = x1 - x0, y1 - y0
    rad = int(unit * 0.05)
    sc = max(w / keyart.width, h / keyart.height)
    assert sc <= 1.0 + 1e-6, f"refusing to upscale key art ({sc:.3f}x)"
    art = keyart.resize((math.ceil(keyart.width * sc), math.ceil(keyart.height * sc)), Image.LANCZOS)
    ox = (art.width - w) // 2
    art = art.crop((ox, 0, ox + w, h))
    mask = aa_layer((w, h), lambda d, s: d.rounded_rectangle([0, 0, w * s - 1, h * s - 1], rad * s, fill=(255, 255, 255, 255)))
    canvas.paste(art, (x0, y0), mask.split()[3])
    ink_w, rule_w = max(4, int(unit * 0.011)), max(3, int(unit * 0.006))
    gap = ink_w + int(unit * 0.006)

    def frame(d, s):
        d.rounded_rectangle([gap * s, gap * s, (w - gap) * s, (h - gap) * s], max(1, rad - gap) * s,
                            outline=BURGUNDY + (255,), width=rule_w * s)
        d.rounded_rectangle([0, 0, w * s - 1, h * s - 1], rad * s, outline=INK + (255,), width=ink_w * s)

    lay = aa_layer((w, h), frame)
    canvas.paste(lay, (x0, y0), lay)


def figure_mask(fig: Image.Image, height_px: float, anchor_x: float, base_y: float, align: str):
    """Placement box + boolean alpha of a figure exactly as paste_figure() would place it (no drawing)."""
    sc = height_px / fig.height
    f = fig.split()[3].resize((max(1, round(fig.width * sc)), max(1, round(fig.height * sc))), Image.LANCZOS)
    x = {"center": anchor_x - f.width / 2, "left": anchor_x, "right": anchor_x - f.width}[align]
    x, y = int(round(x)), int(round(base_y - f.height))
    return (x, y, x + f.width, y + f.height), np.asarray(f) > 128


def mask_gap(a_box, a_mask, b_box, b_mask) -> float:
    """Smallest pixel distance between two placed masks (0 if they overlap)."""
    x0, y0 = min(a_box[0], b_box[0]), min(a_box[1], b_box[1])
    x1, y1 = max(a_box[2], b_box[2]), max(a_box[3], b_box[3])
    A = np.zeros((y1 - y0, x1 - x0), bool)
    B = np.zeros_like(A)
    A[a_box[1] - y0:a_box[3] - y0, a_box[0] - x0:a_box[2] - x0] = a_mask
    B[b_box[1] - y0:b_box[3] - y0, b_box[0] - x0:b_box[2] - x0] = b_mask
    if (A & B).any():
        return 0.0
    return float(ndimage.distance_transform_edt(~B)[A].min())


def paste_figure(canvas: Image.Image, fig: Image.Image, height_px: float, anchor_x: float, base_y: float,
                 align: str, ground_rgb) -> tuple[int, int, int, int]:
    sc = height_px / fig.height
    assert sc <= 1.0 + 1e-6, f"refusing to upscale canonical art ({sc:.3f}x)"
    f = fig.resize((max(1, round(fig.width * sc)), max(1, round(fig.height * sc))), Image.LANCZOS)
    x = {"center": anchor_x - f.width / 2, "left": anchor_x, "right": anchor_x - f.width}[align]
    x, y = int(round(x)), int(round(base_y - f.height))
    # flat cel contact shadow under the feet (darker parchment ellipse)
    al = np.asarray(f.split()[3])
    rows = al[int(f.height * 0.93):] > 128
    cols = np.where(rows.any(axis=0))[0]
    if cols.size:
        cx0, cx1 = cols.min(), cols.max()
        pad = (cx1 - cx0) * 0.08
        sh = f.height * 0.035
        ImageDraw.Draw(canvas).ellipse([x + cx0 - pad, y + f.height - sh * 0.9, x + cx1 + pad, y + f.height + sh * 0.6],
                                       fill=shade(ground_rgb, 0.86))
    canvas.paste(f, (x, y), f)
    return x, y, x + f.width, y + f.height


def ribbon(canvas: Image.Image, rect, unit: float) -> None:
    """Ink-outlined burgundy banner with swallowtail ends (author name is live text on top)."""
    x0, y0, x1, y1 = (int(round(v)) for v in rect)
    w, h = x1 - x0, y1 - y0
    tail, drop = int(h * 0.62), int(h * 0.28)
    W, H = w + 2 * tail, h + drop
    ink_w = max(3, int(unit * 0.006))

    def draw(d, s):
        P = lambda pts: [(px * s, py * s) for px, py in pts]
        left = [(0, drop), (tail * 1.25, drop), (tail * 1.25, H - 1), (0, H - 1), (tail * 0.42, drop + (H - drop) / 2)]
        right = [(W - 1, drop), (W - tail * 1.25, drop), (W - tail * 1.25, H - 1), (W - 1, H - 1), (W - tail * 0.42, drop + (H - drop) / 2)]
        for poly in (left, right):
            d.polygon(P(poly), fill=BURGUNDY_DARK + (255,), outline=INK + (255,), width=ink_w * s)
        d.rectangle(P([(tail, 0), (W - tail, h)]), fill=BURGUNDY + (255,), outline=INK + (255,), width=ink_w * s)
        for fy in (0.17, 0.83):
            d.line(P([(tail + ink_w * 3, h * fy), (W - tail - ink_w * 3, h * fy)]), fill=CREAM + (255,), width=max(1, ink_w // 2) * s)

    lay = aa_layer((W, H), draw)
    canvas.paste(lay, (x0 - tail, y0), lay)


# ---------------------------------------------------------------------------
# 3. Layout
# ---------------------------------------------------------------------------

@dataclass
class TextItem:
    kind: str           # "title" | "author" | "tagline" | "blurb"
    x: float            # art px
    y: float
    w: float
    h: float = 0.0
    sizes: tuple = ()


def font_metrics(font_file: str):
    return ImageFont.truetype(str(FONTS / font_file), 1000)


def fit_size(font_file: str, text: str, target_w: float, tracking_em: float = 0.0) -> float:
    f = font_metrics(font_file)
    return 1000 * target_w / (f.getlength(text) + tracking_em * 1000 * (len(text) - 1))


def cap_height(font_file: str, size: float) -> float:
    f = font_metrics(font_file)
    b = f.getbbox("H")
    return (b[3] - b[1]) / 1000 * size


def compose_front(canvas, trim, cuts, keyart, ground) -> list[TextItem]:
    """Front panel art inside `trim` (x, y, w, h in art px). Returns live-text items."""
    X, Y, W, H = trim
    texts = []
    # Title: two hand-lettered lines, ink black + one flat burgundy offset
    s1 = s2 = min(fit_size(DISPLAY_BLACK, "SONNY\u2019S", W * 0.76, 0.02), fit_size(DISPLAY_BLACK, "SHINING", W * 0.76, 0.02))
    assert cap_height(DISPLAY_BLACK, s2) >= 0.09 * H and cap_height(DISPLAY_BLACK, s1) >= 0.09 * H, "title cap height < 9% of cover height"
    texts.append(TextItem("title", X + W * 0.05, Y + H * 0.032, W * 0.90, sizes=(s1, s2)))

    title_bottom = Y + H * 0.032 + (cap_height(DISPLAY_BLACK, s1) + cap_height(DISPLAY_BLACK, s2)) * 1.32
    win_w = W * 0.86
    win_h = win_w * keyart.height / keyart.width
    win_top = max(title_bottom + H * 0.008, Y + H * 0.25)
    framed_window(canvas, (X + W * 0.07, win_top, X + W * 0.93, win_top + win_h), keyart, W)

    # Lucy (upper-left, a step back) faces Sonny (right foreground, throwing toward her).
    # No tangents: Lucy keeps >= 0.12 in clear of Sonny, Sonny's ear clears the window frame by >= 0.1 in.
    px_in = DPI  # all art layers are 300 px per inch
    base = Y + H * 0.905
    sonny = cuts["sonny"]
    sonny_h = min(sonny.height, W * 0.66 * sonny.height / sonny.width)
    s_box, s_mask = figure_mask(sonny, sonny_h, X + W * 0.955, base, "right")
    win_bottom = win_top + win_h
    ear_gap = s_box[1] - win_bottom
    assert ear_gap >= 0.1 * px_in or ear_gap <= -0.2 * px_in, f"Sonny's ear is tangent to the window ({ear_gap / px_in:.2f} in)"
    ball_top = base - sonny_h * (1 - 0.12)  # ball sits ~12% down Sonny's cutout
    lucy_feet = min(Y + H * 0.64, ball_top + H * 0.06)
    while True:
        lucy_h = min(cuts["lucy"].height, H * 0.34, lucy_feet - title_bottom - H * 0.004)
        l_box, l_mask = figure_mask(cuts["lucy"], lucy_h, X + W * 0.045, lucy_feet, "left")
        gap = mask_gap(l_box, l_mask, s_box, s_mask)
        if gap >= 0.12 * px_in:
            break
        lucy_feet -= H * 0.004  # step her back (up the page) until she clears Sonny
    print(f"    front: Lucy/Sonny gap {gap / px_in:.2f} in, Sonny ear/window gap {ear_gap / px_in:.2f} in")
    # Lucy stays >= 0.27 in clear of the spine fold on the paperback (front panel starts at the fold)
    paste_figure(canvas, cuts["lucy"], lucy_h, X + W * 0.045, lucy_feet, "left", ground)
    # Sonny's glove stays >= 0.25 in inside the trim (KDP: keep important art >= 0.125 in from trim)
    paste_figure(canvas, sonny, sonny_h, X + W * 0.955, base, "right", ground)

    rib_h = H * 0.05
    rib = (X + W * 0.22, Y + H * 0.921, X + W * 0.78, Y + H * 0.921 + rib_h)
    ribbon(canvas, rib, W)
    texts.append(TextItem("author", rib[0], rib[1], rib[2] - rib[0], h=rib_h, sizes=(rib_h * 0.84,)))
    return texts


BLURB = [
    ("b", "New Year\u2019s Eve turns bloody in a heartbeat when Lucy slips out the back of Bertie\u2019s Bustling Bubbles "
          "and climbs into a white bowling-pin limousine\u2014belonging to Kewpie, the crooked rival who owns half the city."),
    ("p", "Thirteen minutes to midnight, pro bowler Sonny thought he finally had it all: champagne, confetti, and the "
          "redhead of his dreams laughing at his side. Then the bartender whispers in her ear, and she\u2019s gone\u2014trailing "
          "a giggle into the freezing night."),
    ("p", "Armed with a ball-shining towel, raw grit, and an obsession that refuses to quit, Sonny tears through eight "
          "grindhouse gauntlets of surreal urban mayhem. But Lucy never asked to be rescued, and the line between devoted "
          "hero and unstoppable monster is narrower than a bowling lane."),
    ("i", "A fast, one-sitting pulp-noir novella\u2014a blood-soaked beat-em-up fever dream of dark humor, absurd boss "
          "fights, and over-the-top grindhouse carnage with a gut-punch ending."),
]
TAGLINE = ("SHE KEEPS RUNNING.", "SONNY KEEPS FOLLOWING.")


def compose_back(canvas, trim, cuts, ground, barcode_top_px: float, barcode_left_px: float) -> list[TextItem]:
    X, Y, W, H = trim
    ts = fit_size(DISPLAY_BLACK, TAGLINE[1], W * 0.72, 0.03)
    texts = [TextItem("tagline", X + W * 0.07, Y + H * 0.05, W * 0.86, sizes=(ts,)),
             TextItem("blurb", X + W * 0.085, Y + H * 0.05 + cap_height(DISPLAY_BLACK, ts) * 3.0, W * 0.83, sizes=(11.2 / 72 * DPI,))]
    # Bertie lower-left on the ground line; Kewpie standing above the barcode zone (both clear of it)
    paste_figure(canvas, cuts["bertie"], min(cuts["bertie"].height, H * 0.40), X + W * 0.05, Y + H * 0.965, "left", ground)
    k_base = barcode_top_px - 0.16 * DPI
    k = paste_figure(canvas, cuts["kewpie"], min(cuts["kewpie"].height, H * 0.30), X + W * 0.955, k_base, "right", ground)
    assert k[3] <= barcode_top_px - BARCODE_PAD * DPI, "Kewpie intrudes into the barcode zone"
    return texts


# ---------------------------------------------------------------------------
# 4. Typst overlay (live text, fonts embedded from publish/fonts only)
# ---------------------------------------------------------------------------

_PX2PT = 72 / DPI


def pt(px: float) -> str:
    return f"{px * _PX2PT:.3f}pt"


def tesc(s: str) -> str:
    for ch in "\\*_#$@[]<>`~":
        s = s.replace(ch, "\\" + ch)
    return s


def rgb(c) -> str:
    return f"rgb({c[0]}, {c[1]}, {c[2]})"


def typst_text(items: list[TextItem]) -> str:
    out = []
    for it in items:
        if it.kind == "title":
            s1, s2 = it.sizes
            for (dx, dy), col in (((0.035, 0.035), BURGUNDY), ((0, 0), INK)):
                out.append(
                    f'#place(top + left, dx: {pt(it.x + dx * s2)}, dy: {pt(it.y + dy * s2)}, block(width: {pt(it.w)})[\n'
                    f'  #set par(leading: {pt(s1 * 0.10)}, spacing: 0pt)\n'
                    f'  #set text(font: "{DISPLAY_FAMILY}", weight: "black", tracking: 0.02em, fill: {rgb(col)}, top-edge: "cap-height", bottom-edge: "baseline")\n'
                    f'  #align(center)[#text(size: {pt(s1)})[SONNY\u2019S]\\\n  #text(size: {pt(s2)})[SHINING]]\n'
                    f'])\n')
        elif it.kind == "author":
            out.append(
                f'#place(top + left, dx: {pt(it.x)}, dy: {pt(it.y)}, box(width: {pt(it.w)}, height: {pt(it.h)})[\n'
                f'  #align(center + horizon)[#text(font: "{DISPLAY_FAMILY}", weight: "black", size: {pt(it.sizes[0] * 0.62)}, '
                f'tracking: 0.08em, fill: {rgb(CREAM)}, top-edge: "cap-height", bottom-edge: "baseline")[{tesc(AUTHOR.upper())}]]\n'
                f'])\n')
        elif it.kind == "tagline":
            s = it.sizes[0]
            out.append(
                f'#place(top + left, dx: {pt(it.x)}, dy: {pt(it.y)}, block(width: {pt(it.w)})[\n'
                f'  #set par(leading: {pt(s * 0.22)}, spacing: 0pt)\n'
                f'  #set text(font: "{DISPLAY_FAMILY}", weight: "black", size: {pt(s)}, tracking: 0.03em, fill: {rgb(BURGUNDY)}, top-edge: "cap-height", bottom-edge: "baseline")\n'
                f'  #align(center)[{tesc(TAGLINE[0])}\\\n  {tesc(TAGLINE[1])}]\n'
                f'])\n')
        elif it.kind == "blurb":
            paras = []
            for kind, txt in BLURB:
                t = tesc(txt)
                paras.append({"b": f'#text(weight: "bold")[{t}]', "i": f'#text(style: "italic")[{t}]'}.get(kind, t))
            out.append(
                f'#place(top + left, dx: {pt(it.x)}, dy: {pt(it.y)}, block(width: {pt(it.w)})[\n'
                f'  #set text(font: "{SERIF_FAMILY}", size: {pt(it.sizes[0])}, fill: {rgb(INK)}, hyphenate: false)\n'
                f'  #set par(justify: true, leading: 0.58em, spacing: 0.9em)\n'
                + "\n\n".join(paras) + "\n])\n")
    return "".join(out)


def typst_doc(page_w_pt: float, page_h_pt: float, art_name: str | None, items: list[TextItem]) -> str:
    art = f'#place(top + left, image("{art_name}", width: 100%, height: 100%, fit: "stretch"))\n' if art_name else ""
    return (
        f'#set document(title: "{TITLE}", author: "{AUTHOR}", date: datetime(year: 2026, month: 12, day: 7))\n'
        f'#set page(width: {page_w_pt:.4f}pt, height: {page_h_pt:.4f}pt, margin: 0pt)\n'
        f'#set text(lang: "en", fallback: false)\n'
        + art
        + typst_text(items))


def compile_typst(src: str, fmt: str = "pdf", ppi: float | None = None) -> bytes:
    main = WORK / "cover.typ"
    main.write_text(src, encoding="utf-8")
    kw = dict(root=str(WORK), font_paths=[str(FONTS)], ignore_system_fonts=True, format=fmt)
    if ppi:
        kw["ppi"] = ppi
    data, warnings = typst.compile_with_warnings(str(main), **kw)
    for w in warnings:
        print(f"[typst warning] {w}")
    assert not warnings, "Typst emitted warnings (missing glyph / font?)"
    return data


# ---------------------------------------------------------------------------
# 5. Builders
# ---------------------------------------------------------------------------

def save_art_jpeg(img: Image.Image, name: str) -> Path:
    p = WORK / name
    img.convert("RGB").save(p, "JPEG", quality=95, subsampling=0, dpi=(DPI, DPI), icc_profile=SRGB_ICC)
    return p


def build_ebook(cuts, keyart, ground) -> Path:
    global _PX2PT
    _PX2PT = 72 / DPI
    canvas = parchment(EBOOK_W, EBOOK_H, ground, SEED)
    texts = compose_front(canvas, (0, 0, EBOOK_W, EBOOK_H), cuts, keyart, ground)
    save_art_jpeg(canvas, "art-ebook.jpg")
    png = compile_typst(typst_doc(EBOOK_W * 72 / DPI, EBOOK_H * 72 / DPI, "art-ebook.jpg", texts), fmt="png", ppi=DPI)
    im = Image.open(io.BytesIO(png)).convert("RGB")
    assert im.size == (EBOOK_W, EBOOK_H), im.size
    out = PUBLISH / "sonnys-shining-ebook-cover.jpg"
    im.save(out, "JPEG", quality=90, subsampling=0, dpi=(DPI, DPI), icc_profile=SRGB_ICC, optimize=True)
    return out


def wrap_geometry(stock: str) -> dict:
    spine = round(PAGES * SPINE_PER_PAGE[stock], 3)  # KDP cover calculator rounds to 0.001"
    width = BLEED + TRIM_W + spine + TRIM_W + BLEED
    height = BLEED + TRIM_H + BLEED
    fold_l = BLEED + TRIM_W
    return {"stock": stock, "spine": spine, "width": width, "height": height, "fold_l": fold_l, "fold_r": fold_l + spine,
            # barcode box (inches, origin = top-left of the full cover PDF)
            "barcode": (fold_l - BARCODE_INSET - BARCODE_W, height - BLEED - BARCODE_INSET - BARCODE_H,
                        fold_l - BARCODE_INSET, height - BLEED - BARCODE_INSET)}


def build_wrap(stock: str, cuts, keyart, ground) -> Path:
    global _PX2PT
    g = wrap_geometry(stock)
    wpx, hpx = math.ceil(g["width"] * DPI - 1e-6), math.ceil(g["height"] * DPI - 1e-6)
    sx, sy = wpx / g["width"], hpx / g["height"]  # art px per inch (>= 300)
    _PX2PT = 72 * g["width"] / wpx
    bx0, by0, bx1, by1 = g["barcode"]
    flat = (( bx0 - BARCODE_PAD) * sx, (by0 - BARCODE_PAD) * sy, (bx1 + BARCODE_PAD) * sx, (by1 + BARCODE_PAD) * sy)
    canvas = parchment(wpx, hpx, ground, SEED + 7, flat_rects=[flat])
    front = (g["fold_r"] * sx, BLEED * sy, TRIM_W * sx, TRIM_H * sy)
    back = (BLEED * sx, BLEED * sy, TRIM_W * sx, TRIM_H * sy)
    texts = compose_front(canvas, front, cuts, keyart, ground)
    texts += compose_back(canvas, back, cuts, ground, barcode_top_px=flat[1], barcode_left_px=flat[0])
    # guard: barcode zone must still be the flat ground colour
    zone = np.asarray(canvas.crop(tuple(int(v) for v in (flat[0] + 1, flat[1] + 1, flat[2] - 1, flat[3] - 1))))
    assert (zone == np.array(ground, np.uint8)).all(), "barcode zone is not blank"
    art = f"art-wrap-{stock}.jpg"
    save_art_jpeg(canvas, art)
    pdf = compile_typst(typst_doc(g["width"] * 72, g["height"] * 72, art, texts))
    # text-only twin (same layout, no art) so check_covers.py can verify text ink vs. safe areas exactly
    (WORK / f"text-only-{stock}.pdf").write_bytes(compile_typst(typst_doc(g["width"] * 72, g["height"] * 72, None, texts)))
    # Add explicit TrimBox / BleedBox (Typst writes MediaBox only)
    reader = PdfReader(io.BytesIO(pdf))
    writer = PdfWriter(clone_from=reader)
    page = writer.pages[0]
    mw, mh = float(page.mediabox.width), float(page.mediabox.height)
    b = BLEED * 72
    page.bleedbox = RectangleObject([0, 0, mw, mh])
    page.trimbox = RectangleObject([b, b, mw - b, mh - b])
    buf = io.BytesIO()
    writer.pdf_header = b"%PDF-1.7"  # match Typst's output version (pypdf defaults to 1.3)
    writer.write(buf)
    out = PUBLISH / f"sonnys-shining-paperback-cover-{stock}.pdf"
    out.write_bytes(buf.getvalue())
    return out


def proofs(stock: str) -> None:
    """Render the final PDF with a KDP-template overlay (trim, folds, spine margins, safe area, barcode box)."""
    g = wrap_geometry(stock)
    PROOF.mkdir(parents=True, exist_ok=True)
    pdf = PUBLISH / f"sonnys-shining-paperback-cover-{stock}.pdf"
    stem = PROOF / f"render-{stock}"
    if shutil.which("pdftoppm"):
        subprocess.run(["pdftoppm", "-r", "100", "-png", "-singlefile", str(pdf), str(stem)], check=True)
        img = Image.open(f"{stem}.png").convert("RGB")
    else:
        img = Image.open(WORK / f"art-wrap-{stock}.jpg").convert("RGB")
    s = img.width / g["width"]
    d = ImageDraw.Draw(img)
    P = lambda v: v * s
    d.rectangle([P(BLEED), P(BLEED), P(g["width"] - BLEED), P(g["height"] - BLEED)], outline=(0, 160, 255), width=2)
    for fx in (g["fold_l"], g["fold_r"]):
        d.line([P(fx), 0, P(fx), img.height], fill=(255, 0, 255), width=1)
    for fx in (g["fold_l"] - 0.0625, g["fold_r"] + 0.0625):
        d.line([P(fx), 0, P(fx), img.height], fill=(255, 150, 0), width=1)
    x0, y0, x1, y1 = g["barcode"]
    d.rectangle([P(x0), P(y0), P(x1), P(y1)], outline=(255, 0, 0), width=2)
    m = BLEED + 0.25
    d.rectangle([P(m), P(m), P(g["fold_l"] - 0.25), P(g["height"] - m)], outline=(0, 200, 0), width=1)
    d.rectangle([P(g["fold_r"] + 0.25), P(m), P(g["width"] - m), P(g["height"] - m)], outline=(0, 200, 0), width=1)
    img.save(PROOF / f"template-overlay-{stock}.png")


def cutout_sheet(cuts: dict[str, Image.Image]) -> None:
    PROOF.mkdir(parents=True, exist_ok=True)
    for name, bg in (("magenta", (255, 0, 255)), ("black", (0, 0, 0))):
        tiles = []
        for im in cuts.values():
            t = Image.new("RGB", im.size, bg)
            t.paste(im, (0, 0), im)
            t.thumbnail((700, 700))
            tiles.append(t)
        sheet = Image.new("RGB", (sum(t.width for t in tiles) + 20 * len(tiles), 720), bg)
        x = 10
        for t in tiles:
            sheet.paste(t, (x, 10))
            x += t.width + 20
        sheet.save(PROOF / f"cutouts-on-{name}.png")


def main() -> None:
    ap = argparse.ArgumentParser(description="Build Sonny's Shining KDP covers from art/reference/.")
    ap.add_argument("--proof", action="store_true", help="write cutout sheets + template overlays to publish/_proof/")
    ap.add_argument("--no-epub", action="store_true", help="do not rebuild the EPUB")
    args = ap.parse_args()

    WORK.mkdir(parents=True, exist_ok=True)
    cuts, ground = cutouts()
    print(f"  ground parchment = {ground} (median of plate parchment)")
    keyart = load_plate(KEYART).crop(KEYART_BOX)
    ebook = build_ebook(cuts, keyart, ground)
    print(f"eBook cover: {ebook.name} ({ebook.stat().st_size:,} bytes)")
    for stock in ("cream", "white"):
        p = build_wrap(stock, cuts, keyart, ground)
        g = wrap_geometry(stock)
        print(f"Paperback {stock}: {p.name} {g['width']:.3f} x {g['height']:.3f} in (spine {g['spine']:.3f} in), {p.stat().st_size:,} bytes")
        if args.proof:
            proofs(stock)
    if args.proof:
        cutout_sheet(cuts)
        for tw in (150, 300):  # Amazon search/thumbnail legibility
            im = Image.open(ebook).convert("RGB")
            im.resize((tw, round(tw * im.height / im.width)), Image.LANCZOS).save(PROOF / f"ebook-thumb-{tw}.png")
    if not args.no_epub:
        out = PUBLISH / "sonnys-shining.epub"
        book.build_epub(book.parse_novel(book.DEFAULT_NOVEL), AUTHOR, None, out, cover_jpg=ebook)
        print(f"EPUB with cover: {out.name} ({out.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
