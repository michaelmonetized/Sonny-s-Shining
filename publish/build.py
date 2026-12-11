#!/usr/bin/env python3
"""
Build pipeline for Sonny's Shining (KDP-ready EPUB 3.0 + 6x9 Print Interior PDF).

Usage:
    uv run --with typst --with pypdf python3 publish/build.py
    uv run --with typst --with pypdf python3 publish/build.py --author "Michael Hurley"
    uv run --with typst --with pypdf python3 publish/build.py --isbn "979-8-XXXXXXXXX-X"
    uv run --with typst --with pypdf python3 publish/build.py --epub-only --cover publish/sonnys-shining-ebook-cover.jpg

The Kindle cover is embedded only when --cover is given (publish/build_covers.py does this automatically).
"""

from __future__ import annotations

import argparse
import html
import io
import re
import uuid
import zipfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import List, Tuple

import typst
from pypdf import PdfReader, PdfWriter
from pypdf.generic import DecodedStreamObject, NameObject

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_NOVEL = REPO_ROOT / "NOVEL.md"
PUBLISH_DIR = Path(__file__).resolve().parent

BOOK_TITLE = "Sonny's Shining"
DEFAULT_AUTHOR = "Michael Hurley"
PUBLISHER_IMPRINT = "Independently published"
PUB_DATE = "2026-12-07"
EDITION_LABEL = "First Edition — December 2026"
BOOK_NAMESPACE = uuid.UUID("a3f18c72-9d4e-4b61-8c23-6e910f2a4b7d")


@dataclass
class Block:
    kind: str  # "para", "subtitle", "dinkus", "end_mark", "tribute", "coda_para", "fin"
    text: str = ""


@dataclass
class Section:
    slug: str
    kind: str  # "prelude", "chapter", "epilogue"
    label: str  # e.g. "PRELUDE", "CHAPTER ONE", "EPILOGUE"
    title: str  # e.g. "", "BUBBLES AND PROMISES", "THE MORNING AFTER"
    toc_title: str
    blocks: List[Block] = field(default_factory=list)


def smart_typography(text: str) -> str:
    """
    Convert straight ASCII punctuation into proper typographic characters while
    leaving Markdown emphasis delimiters (_ and **) intact for later tokenization.
    """
    text = text.replace("...", "\u2026")

    out: List[str] = []
    double_open = False
    n = len(text)

    for i, ch in enumerate(text):
        next_ch = text[i + 1] if i + 1 < n else ""

        if ch == '"':
            if not double_open:
                out.append("\u201c")
                double_open = True
            else:
                out.append("\u201d")
                double_open = False
        elif ch == "'":
            # Inspect already-converted output, skipping any number of inline emphasis markers (_ or *).
            j = len(out) - 1
            while j >= 0 and out[j] in ("_", "*"):
                j -= 1
            prev_non_md = out[j] if j >= 0 else ""

            is_open_ctx = prev_non_md in ("", " ", "\t", "\u201c", "(", "[", "\u2014")
            is_close_follow = next_ch in ("", " ", "\t", ".", ",", "!", "?", ";", ":", '"', "\u201d", "\u2014")

            if is_open_ctx and not is_close_follow:
                rest = text[i + 1 : i + 10].lower()
                # Common leading-apostrophe elisions & abbreviated years ('em, 'til, 'cause, '90s, etc.)
                if (
                    re.match(r"^(em|til|cause|bout|round|n)\b", rest)
                    or re.match(r"^\d{2}s?\b", rest)
                ):
                    out.append("\u2019")
                else:
                    out.append("\u2018")
            else:
                out.append("\u2019")
        else:
            out.append(ch)

    result = "".join(out)
    assert not double_open, f"Unbalanced double quotes in paragraph: {text!r}"
    assert '"' not in result and "'" not in result, f"Straight quotes left in: {result!r}"
    assert "..." not in result, f"ASCII ellipsis left in: {result!r}"
    return result


def tokenize_inline(text: str) -> List[Tuple[str, str]]:
    """
    Parse inline Markdown (_italic_ and **bold**) after smart typography.
    Returns list of (kind, content) where kind in {"text", "em", "strong"}.
    """
    s = smart_typography(text)
    tokens: List[Tuple[str, str]] = []
    pattern = re.compile(r"(\*\*[^*]+\*\*|_[^_]+_)")
    pos = 0
    for m in pattern.finditer(s):
        if m.start() > pos:
            tokens.append(("text", s[pos : m.start()]))
        tok = m.group(0)
        if tok.startswith("**") and tok.endswith("**"):
            tokens.append(("strong", tok[2:-2]))
        elif tok.startswith("_") and tok.endswith("_"):
            tokens.append(("em", tok[1:-1]))
        pos = m.end()
    if pos < len(s):
        tokens.append(("text", s[pos:]))

    for _, val in tokens:
        assert "_" not in val and "*" not in val, f"Unparsed inline markup in: {text!r}"
    return tokens


def render_xhtml_inline(text: str, italic_tag: str = "em") -> str:
    parts: List[str] = []
    for kind, val in tokenize_inline(text):
        escaped = html.escape(val, quote=False)
        if kind == "em":
            parts.append(f"<{italic_tag}>{escaped}</{italic_tag}>")
        elif kind == "strong":
            parts.append(f"<strong>{escaped}</strong>")
        else:
            parts.append(escaped)
    return "".join(parts)


def typst_escape(text: str) -> str:
    """Escape characters with special meaning in Typst content mode ([...])."""
    replacements = {
        "\\": "\\\\",
        "#": "\\#",
        "$": "\\$",
        "@": "\\@",
        "<": "\\<",
        ">": "\\>",
        "*": "\\*",
        "_": "\\_",
        "`": "\\`",
        "[": "\\[",
        "]": "\\]",
        "~": "\\~",
        "/": "\\/",
    }
    return "".join(replacements.get(c, c) for c in text)


def typst_str_escape(text: str) -> str:
    """Escape characters with special meaning inside Typst double-quoted string literals ("...")."""
    return text.replace("\\", "\\\\").replace('"', '\\"')


def render_typst_inline(text: str) -> str:
    """
    Render inline Markdown to Typst content while preventing mid-sentence
    line-leading em-dashes (CMOS 6.82) via Word Joiner (#sym.wj) across both
    plain-text and inline-emphasis boundaries.
    """
    tokens = tokenize_inline(text)
    parts: List[str] = []
    prev_char = ""

    def emit_with_wj(raw: str) -> str:
        nonlocal prev_char
        out_chunks: List[str] = []
        for ch in raw:
            if ch == "\u2014" and prev_char and prev_char not in (" ", "\t", "\u201c", "\u2018", "(", "["):
                out_chunks.append("#sym.wj\u2014")
            else:
                out_chunks.append(typst_escape(ch))
            prev_char = ch
        return "".join(out_chunks)

    for kind, val in tokens:
        if kind == "em":
            # Prevent break if the preceding token ended with non-space and this span starts with —
            rendered_val = emit_with_wj(val)
            parts.append(f"#emph[{rendered_val}]")
        elif kind == "strong":
            rendered_val = emit_with_wj(val)
            parts.append(f"#strong[{rendered_val}]")
        else:
            parts.append(emit_with_wj(val))
    return "".join(parts)


def to_title_case(raw: str) -> str:
    """Convert ALL CAPS chapter heading to clean Title Case for TOC, EPUB HTML, and metadata."""
    minor = {
        "a", "an", "and", "as", "at", "but", "by", "en", "for", "from",
        "in", "nor", "of", "on", "or", "the", "to", "up",
    }
    words = raw.split()
    out: List[str] = []
    for idx, w in enumerate(words):
        subparts = w.split("-")
        styled_parts = []
        for s_idx, sub in enumerate(subparts):
            lw = sub.lower()
            is_edge = (idx == 0 and s_idx == 0) or (idx == len(words) - 1 and s_idx == len(subparts) - 1)
            if not is_edge and lw in minor:
                styled_parts.append(lw)
            else:
                if "'" in lw:
                    head, tail = lw.split("'", 1)
                    styled_parts.append(head.capitalize() + "'" + tail)
                else:
                    styled_parts.append(lw.capitalize())
        out.append("-".join(styled_parts))
    return smart_typography(" ".join(out))


def parse_novel(novel_path: Path) -> List[Section]:
    """Parse NOVEL.md into structured story sections (Prelude, Chapters 1-32, Epilogue)."""
    raw_lines = novel_path.read_text(encoding="utf-8").splitlines()

    sections: List[Section] = []
    current: Section | None = None
    skip_section = False
    in_coda = False
    chapter_num = 0

    for line_no, raw in enumerate(raw_lines, 1):
        line = raw.strip()
        if not line:
            continue

        if line.startswith("# "):
            continue

        if line.startswith("## "):
            heading = line[3:].strip()
            in_coda = False
            if heading in ("INSIDE COVER", "BACK COVER"):
                skip_section = True
                current = None
                continue

            skip_section = False
            if heading == "PRELUDE":
                current = Section(
                    slug="prelude",
                    kind="prelude",
                    label="PRELUDE",
                    title="",
                    toc_title="Prelude",
                )
                sections.append(current)
            elif heading.startswith("CHAPTER "):
                chapter_num += 1
                if ":" in heading:
                    label_raw, title_raw = heading.split(":", 1)
                    label = label_raw.strip()
                    title = title_raw.strip()
                else:
                    label = heading
                    title = ""
                toc_label = to_title_case(label)
                toc_sub = to_title_case(title) if title else ""
                toc_title = f"{toc_label}: {toc_sub}" if toc_sub else toc_label
                current = Section(
                    slug=f"ch{chapter_num:02d}",
                    kind="chapter",
                    label=label,
                    title=title,
                    toc_title=toc_title,
                )
                sections.append(current)
            elif heading.startswith("EPILOGUE"):
                if ":" in heading:
                    label_raw, title_raw = heading.split(":", 1)
                    label = label_raw.strip()
                    title = title_raw.strip()
                else:
                    label = "EPILOGUE"
                    title = ""
                toc_title = f"Epilogue: {to_title_case(title)}" if title else "Epilogue"
                current = Section(
                    slug="epilogue",
                    kind="epilogue",
                    label=label,
                    title=title,
                    toc_title=toc_title,
                )
                sections.append(current)
            else:
                raise ValueError(f"Unexpected H2 heading on line {line_no}: {heading}")
            continue

        if skip_section or current is None:
            continue

        if line == "---":
            if current.kind == "epilogue" and current.blocks and not in_coda:
                current.blocks.append(Block(kind="dinkus"))
                in_coda = True
            continue

        if line == "**THE END**":
            current.blocks.append(Block(kind="end_mark", text="THE END"))
            continue

        if line == "**FIN**":
            current.blocks.append(Block(kind="fin", text="FIN"))
            continue

        if current.kind == "prelude" and not current.blocks and line.startswith("_") and line.endswith("_"):
            current.blocks.append(Block(kind="subtitle", text=line[1:-1]))
            continue

        if (
            current.kind == "chapter"
            and current.blocks
            and current.blocks[-1].kind == "end_mark"
            and line.startswith("_")
            and line.endswith("_")
        ):
            current.blocks.append(Block(kind="tribute", text=line[1:-1]))
            continue

        if current.kind == "epilogue" and in_coda:
            current.blocks.append(Block(kind="coda_para", text=line))
            continue

        current.blocks.append(Block(kind="para", text=line))

    assert len(sections) == 34, f"Expected 34 story sections (Prelude + 32 chapters + Epilogue), got {len(sections)}"
    assert sections[0].kind == "prelude"
    assert sections[-1].kind == "epilogue"
    return sections


def book_description_plain() -> str:
    return smart_typography(
        "New Year's Eve turns bloody in a heartbeat when Lucy slips out the back of Bertie's "
        "Bustling Bubbles and climbs into a white limousine shaped like a giant bowling pin—"
        "belonging to Kewpie, the crooked rival who owns half the city. Armed with a ball-shining "
        "towel and an obsession that refuses to quit, pro bowler Sonny tears through eight "
        "grindhouse gauntlets of surreal urban mayhem—from a dive bar and a back-alley kitchen "
        "guarded by a mouse-piloted giant crab to a deranged tenement's fire escape, a red-lit "
        "leather-and-cages parlor, an underground dance club, a chop shop, moonlit docks, and a "
        "pleasure yacht with bowling lanes on deck. A fast, one-sitting pulp-noir beat-em-up "
        "fever dream about dark humor, over-the-top violence, and the razor-thin line between "
        "hero and monster."
    )


def copyright_lines(author: str, isbn: str | None, digital: bool) -> List[str]:
    title_smart = smart_typography(BOOK_TITLE)
    lines = [
        f"_{title_smart}_",
        f"Copyright © 2026 {author}. All rights reserved.",
        (
            "This book is protected under applicable copyright laws. No portion of this work "
            "may be reproduced, stored, or transmitted in any form without written permission "
            "from the author, except for brief quotations used in reviews or commentary."
        ),
        (
            "This is a work of fiction. Names, characters, businesses, places, and incidents "
            "are products of the author's imagination or used fictitiously. Any resemblance to "
            "actual persons, living or dead, or real events is purely coincidental."
        ),
        EDITION_LABEL,
        f"{PUBLISHER_IMPRINT}.",
    ]
    if digital:
        # Never inject a paperback ISBN or future-tense ASIN placeholder into the EPUB
        lines.append("Digital Edition.")
    else:
        if isbn:
            lines.append(f"Paperback ISBN: {isbn}")
        else:
            lines.append("Paperback Edition — Published with a KDP-assigned ISBN (see back cover).")
    return lines


def about_author_paragraphs(author: str) -> List[str]:
    return [
        (
            f"{author} is the creator of _Sonny's Shining_, a pulp-noir tribute to classic "
            "side-scrolling beat-em-ups and the golden age of cinema's strangest stars."
        ),
        (
            "If you enjoyed Sonny's wild New Year's Eve descent—or simply stared at the wall "
            "wondering what just happened—please consider leaving an honest review on Amazon. "
            "Reader reviews are the single best way to help independent fiction find its audience."
        ),
    ]


# ---------------------------------------------------------------------------
# EPUB 3.0 Generator (KDP-compliant + EPUB 2 NCX fallback + DPUB-ARIA)
# ---------------------------------------------------------------------------

EPUB_CSS = """\
@charset "UTF-8";

body {
  margin: 0;
  padding: 0;
}

main, section, nav {
  margin: 0;
  padding: 0;
}

cite {
  font-style: italic;
}

/* Front Matter */
.titlepage {
  text-align: center;
  margin: 0;
  padding-top: 4em;
}

.titlepage h1 {
  font-size: 2.1em;
  font-weight: bold;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin: 0 0 0.5em 0;
  line-height: 1.2;
}

.titlepage p {
  text-indent: 0;
}

.titlepage .ornament {
  font-size: 0.9em;
  letter-spacing: 0.25em;
  margin: 1.4em 0 3.2em 0;
}

.titlepage .author {
  font-size: 1.25em;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  margin: 0;
}

.copyright-page {
  margin: 0;
  padding-top: 2.5em;
  font-size: 0.85em;
  line-height: 1.5;
}

.copyright-page h1 {
  font-size: 1em;
  font-weight: bold;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  text-align: left;
  margin: 0 0 1.2em 0;
  line-height: 1.3;
}

.copyright-page p {
  text-indent: 0;
  margin: 0 0 0.9em 0;
  text-align: left;
}

/* Table of Contents */
.toc-page h1 {
  text-align: center;
  font-size: 1.4em;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  margin: 0 0 1.4em 0;
  padding-top: 1.5em;
  line-height: 1.25;
}

.toc-list {
  list-style-type: none;
  margin: 0;
  padding: 0;
}

.toc-list li {
  margin: 0 0 0.45em 0;
  text-indent: 0;
  text-align: left;
  line-height: 1.35;
}

.toc-list a {
  text-decoration: none;
  color: inherit;
}

/* Chapter Headers */
header.chapter-header {
  text-align: center;
  margin: 0 0 2em 0;
  padding-top: 2.5em;
  page-break-inside: avoid;
  break-inside: avoid;
  page-break-after: avoid;
  break-after: avoid;
}

header.chapter-header h1 {
  margin: 0;
  font-size: 1em;
  font-weight: normal;
  line-height: 1.25;
}

.chapter-label {
  display: block;
  font-size: 0.85em;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  margin: 0 0 0.55em 0;
}

hr.chapter-rule {
  display: block;
  width: 3.5em;
  height: 0;
  border: 0;
  border-top: 1px solid currentColor;
  margin: 0.7em auto 0 auto;
}

.chapter-title {
  display: block;
  font-size: 1.35em;
  font-weight: bold;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  margin: 0;
  line-height: 1.25;
}

.chapter-epigraph {
  font-style: italic;
  text-align: center;
  text-indent: 0;
  margin: 0.8em 0 0 0;
}

/* Story Body */
p {
  margin: 0;
  text-indent: 1.5em;
}

p.first {
  text-indent: 0;
}

p.no-indent {
  text-indent: 0;
  margin-bottom: 0.9em;
}

div.dinkus {
  text-align: center;
  text-indent: 0;
  letter-spacing: 0.5em;
  margin: 1.6em 0;
}

p.end-mark {
  text-align: center;
  text-indent: 0;
  font-weight: bold;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  margin: 2em 0 1.2em 0;
}

p.tribute {
  text-align: center;
  text-indent: 0;
  font-style: italic;
  font-size: 0.95em;
  margin: 0.8em 6% 0 6%;
}

p.coda {
  font-style: italic;
  text-indent: 0;
  margin: 0 0 0.85em 0;
}

/* Back Matter */
.back-matter h1 {
  text-align: center;
  font-size: 1.3em;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  margin: 0 0 1.5em 0;
  padding-top: 2em;
  line-height: 1.25;
}
"""


def xhtml_doc(title: str, body_html: str, body_epub_type: str | None = None) -> str:
    safe_title = html.escape(smart_typography(title))
    body_attr = f' epub:type="{body_epub_type}"' if body_epub_type else ""
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        "<!DOCTYPE html>\n"
        '<html xmlns="http://www.w3.org/1999/xhtml" '
        'xmlns:epub="http://www.idpf.org/2007/ops" '
        'xml:lang="en-US" lang="en-US">\n'
        "<head>\n"
        '  <meta charset="UTF-8"/>\n'
        f"  <title>{safe_title}</title>\n"
        '  <link rel="stylesheet" type="text/css" href="styles/book.css"/>\n'
        "</head>\n"
        f"<body{body_attr}>\n"
        f"{body_html}\n"
        "</body>\n"
        "</html>\n"
    )


def build_epub(
    sections: List[Section], author: str, isbn: str | None, out_path: Path, cover_jpg: Path | None = None
) -> None:
    del isbn  # Paperback ISBN is never injected into the digital EPUB edition
    book_uuid = str(uuid.uuid5(BOOK_NAMESPACE, f"{BOOK_TITLE}|{author}|epub3"))
    title_smart = smart_typography(BOOK_TITLE)
    author_smart = smart_typography(author)
    modified_ts = f"{PUB_DATE}T00:00:00Z"

    author_parts = author_smart.split()
    file_as = f"{author_parts[-1]}, {' '.join(author_parts[:-1])}" if len(author_parts) > 1 else author_smart

    files: dict[str, bytes] = {}
    files["OEBPS/styles/book.css"] = EPUB_CSS.encode("utf-8")

    # 1. Title page (Title Case in HTML, uppercase via CSS; no subtitle to match blank KDP Subtitle)
    tp_html = (
        '<main>\n'
        '  <section epub:type="titlepage" aria-labelledby="title-heading" class="titlepage">\n'
        f'    <h1 id="title-heading">{html.escape(title_smart)}</h1>\n'
        '    <p class="ornament" aria-hidden="true">* * *</p>\n'
        f'    <p class="author">{html.escape(author_smart)}</p>\n'
        "  </section>\n"
        "</main>"
    )
    files["OEBPS/titlepage.xhtml"] = xhtml_doc(BOOK_TITLE, tp_html, body_epub_type="frontmatter").encode("utf-8")

    # 2. Copyright page (with understated visible heading and <cite> for book title)
    cp_paras = "\n".join(
        f"    <p>{render_xhtml_inline(line, italic_tag='cite')}</p>"
        for line in copyright_lines(author_smart, None, digital=True)
    )
    cp_html = (
        "<main>\n"
        '  <section epub:type="copyright-page" aria-labelledby="copyright-heading" class="copyright-page">\n'
        '    <h1 id="copyright-heading">Copyright</h1>\n'
        f"{cp_paras}\n"
        "  </section>\n"
        "</main>"
    )
    files["OEBPS/copyright.xhtml"] = xhtml_doc("Copyright", cp_html, body_epub_type="frontmatter").encode("utf-8")

    # 3. Visible HTML TOC (semantic <nav role="doc-toc">)
    toc_items = []
    for sec in sections:
        toc_items.append(
            f'      <li><a href="{sec.slug}.xhtml">{html.escape(sec.toc_title)}</a></li>'
        )
    toc_items.append('      <li><a href="about.xhtml">About the Author</a></li>')
    toc_html = (
        "<main>\n"
        '  <nav epub:type="toc" role="doc-toc" aria-labelledby="toc-heading" class="toc-page">\n'
        '    <h1 id="toc-heading">Contents</h1>\n'
        '    <ol class="toc-list">\n'
        + "\n".join(toc_items)
        + "\n    </ol>\n"
        "  </nav>\n"
        "</main>"
    )
    files["OEBPS/toc.xhtml"] = xhtml_doc("Contents", toc_html, body_epub_type="frontmatter").encode("utf-8")

    # 4. Story sections (unified <h1>, Title Case in HTML + CSS uppercase, DPUB-ARIA roles)
    for sec in sections:
        if sec.kind == "prelude":
            epub_type, aria_role = "prologue", "doc-prologue"
        elif sec.kind == "epilogue":
            epub_type, aria_role = "epilogue", "doc-epilogue"
        else:
            epub_type, aria_role = "chapter", "doc-chapter"

        heading_id = f"{sec.slug}-heading"
        label_tc = to_title_case(sec.label)
        title_tc = to_title_case(sec.title) if sec.title else ""

        parts: List[str] = [
            "<main>",
            f'  <section epub:type="{epub_type}" role="{aria_role}" aria-labelledby="{heading_id}">',
            '    <header class="chapter-header">',
        ]
        if title_tc:
            parts.append(
                f'      <h1 id="{heading_id}">'
                f'<span class="chapter-label">{html.escape(label_tc)}</span> '
                f'<span class="chapter-title">{html.escape(title_tc)}</span>'
                "</h1>"
            )
        else:
            parts.append(
                f'      <h1 id="{heading_id}">'
                f'<span class="chapter-title">{html.escape(label_tc)}</span>'
                "</h1>"
            )
        parts.append('      <hr class="chapter-rule" role="presentation" aria-hidden="true"/>')

        block_start = 0
        if sec.blocks and sec.blocks[0].kind == "subtitle":
            parts.append(
                f'      <p class="chapter-epigraph" epub:type="epigraph" role="doc-epigraph">'
                f"{render_xhtml_inline(sec.blocks[0].text)}</p>"
            )
            block_start = 1
        parts.append("    </header>")

        first_prose = True
        for blk in sec.blocks[block_start:]:
            if blk.kind == "para":
                cls = ' class="first"' if first_prose else ""
                parts.append(f"    <p{cls}>{render_xhtml_inline(blk.text)}</p>")
                first_prose = False
            elif blk.kind == "dinkus":
                parts.append(
                    '    <div class="dinkus" role="separator" aria-label="Scene break">'
                    '<span aria-hidden="true">* * *</span></div>'
                )
                first_prose = True
            elif blk.kind == "end_mark":
                parts.append(f'    <p class="end-mark">{html.escape(to_title_case(blk.text))}</p>')
            elif blk.kind == "tribute":
                parts.append(f'    <p class="tribute">{render_xhtml_inline(blk.text)}</p>')
            elif blk.kind == "coda_para":
                # Coda paragraphs are italicized via .coda CSS; strip whole-paragraph outer _..._
                inner = blk.text[1:-1] if (blk.text.startswith("_") and blk.text.endswith("_") and blk.text.count("_") == 2) else blk.text
                parts.append(f'    <p class="coda">{render_xhtml_inline(inner)}</p>')
            elif blk.kind == "fin":
                parts.append(f'    <p class="end-mark">{html.escape(to_title_case(blk.text))}</p>')
            else:
                raise ValueError(f"Unhandled block kind in EPUB renderer: {blk.kind!r}")

        parts.append("  </section>")
        parts.append("</main>")
        files[f"OEBPS/{sec.slug}.xhtml"] = xhtml_doc(
            sec.toc_title, "\n".join(parts), body_epub_type="bodymatter"
        ).encode("utf-8")

    # 5. About the Author (body carries epub:type="backmatter"; <cite> for book title)
    about_paras = "\n".join(
        f'    <p class="no-indent">{render_xhtml_inline(p, italic_tag="cite")}</p>'
        for p in about_author_paragraphs(author_smart)
    )
    about_html = (
        "<main>\n"
        '  <section aria-labelledby="about-heading" class="back-matter">\n'
        '    <h1 id="about-heading">About the Author</h1>\n'
        f"{about_paras}\n"
        "  </section>\n"
        "</main>"
    )
    files["OEBPS/about.xhtml"] = xhtml_doc("About the Author", about_html, body_epub_type="backmatter").encode("utf-8")

    # 6. EPUB 3 Navigation Document (nav.xhtml)
    nav_entries = [
        '      <li><a href="titlepage.xhtml">Title Page</a></li>',
        '      <li><a href="copyright.xhtml">Copyright</a></li>',
        '      <li><a href="toc.xhtml">Contents</a></li>',
    ]
    for sec in sections:
        nav_entries.append(f'      <li><a href="{sec.slug}.xhtml">{html.escape(sec.toc_title)}</a></li>')
    nav_entries.append('      <li><a href="about.xhtml">About the Author</a></li>')

    nav_body = (
        '  <nav epub:type="toc" role="doc-toc" id="toc">\n'
        '    <h1>Table of Contents</h1>\n'
        "    <ol>\n"
        + "\n".join(nav_entries)
        + "\n    </ol>\n"
        "  </nav>\n"
        '  <nav epub:type="landmarks" id="landmarks" hidden="">\n'
        '    <h2>Landmarks</h2>\n'
        "    <ol>\n"
        '      <li><a epub:type="titlepage" href="titlepage.xhtml">Title Page</a></li>\n'
        '      <li><a epub:type="copyright-page" href="copyright.xhtml">Copyright</a></li>\n'
        '      <li><a epub:type="toc" href="toc.xhtml">Table of Contents</a></li>\n'
        '      <li><a epub:type="bodymatter" href="prelude.xhtml">Start of Reading</a></li>\n'
        '      <li><a epub:type="backmatter" href="about.xhtml">About the Author</a></li>\n'
        "    </ol>\n"
        "  </nav>"
    )
    files["OEBPS/nav.xhtml"] = xhtml_doc("Navigation", nav_body).encode("utf-8")

    # 7. EPUB 2 Legacy NCX (toc.ncx)
    ncx_points = [
        ("Title Page", "titlepage.xhtml"),
        ("Copyright", "copyright.xhtml"),
        ("Contents", "toc.xhtml"),
    ]
    for sec in sections:
        ncx_points.append((sec.toc_title, f"{sec.slug}.xhtml"))
    ncx_points.append(("About the Author", "about.xhtml"))

    nav_points_xml = []
    for order, (label, src) in enumerate(ncx_points, 1):
        nav_points_xml.append(
            f'    <navPoint id="navPoint-{order}" playOrder="{order}">\n'
            f"      <navLabel><text>{html.escape(label)}</text></navLabel>\n"
            f'      <content src="{src}"/>\n'
            "    </navPoint>"
        )

    ncx_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">\n'
        "  <head>\n"
        f'    <meta name="dtb:uid" content="urn:uuid:{book_uuid}"/>\n'
        '    <meta name="dtb:depth" content="1"/>\n'
        '    <meta name="dtb:totalPageCount" content="0"/>\n'
        '    <meta name="dtb:maxPageNumber" content="0"/>\n'
        "  </head>\n"
        f"  <docTitle><text>{html.escape(title_smart)}</text></docTitle>\n"
        "  <navMap>\n"
        + "\n".join(nav_points_xml)
        + "\n  </navMap>\n"
        "</ncx>\n"
    )
    files["OEBPS/toc.ncx"] = ncx_xml.encode("utf-8")

    # 8. OPF Package Document (content.opf)
    manifest_items = [
        '    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>',
        '    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>',
        '    <item id="css" href="styles/book.css" media-type="text/css"/>',
        '    <item id="titlepage" href="titlepage.xhtml" media-type="application/xhtml+xml"/>',
        '    <item id="copyright" href="copyright.xhtml" media-type="application/xhtml+xml"/>',
        '    <item id="toc" href="toc.xhtml" media-type="application/xhtml+xml"/>',
    ]
    # Optional Kindle cover: manifest-only cover-image (no HTML cover page, per Amazon KPG, so it never shows twice)
    cover_meta = ""
    access_extra = ""
    access_summary = "Reflowable text-only EPUB 3 edition with full structural navigation, DPUB-ARIA landmarks, and dark-mode safe styling."
    if cover_jpg is not None:
        files["OEBPS/images/cover.jpg"] = Path(cover_jpg).read_bytes()
        manifest_items.append(
            '    <item id="cover-image" href="images/cover.jpg" media-type="image/jpeg" properties="cover-image"/>'
        )
        cover_meta = '    <meta name="cover" content="cover-image"/>\n'
        access_extra = '    <meta property="schema:accessMode">visual</meta>\n'
        access_summary = (
            "Reflowable EPUB 3 edition; all content is text, with full structural navigation, DPUB-ARIA landmarks, "
            "and dark-mode safe styling. The only image is the cover, identified in package metadata."
        )
    spine_items = [
        '    <itemref idref="titlepage"/>',
        '    <itemref idref="copyright"/>',
        '    <itemref idref="toc"/>',
    ]
    for sec in sections:
        manifest_items.append(
            f'    <item id="{sec.slug}" href="{sec.slug}.xhtml" media-type="application/xhtml+xml"/>'
        )
        spine_items.append(f'    <itemref idref="{sec.slug}"/>')

    manifest_items.append(
        '    <item id="about" href="about.xhtml" media-type="application/xhtml+xml"/>'
    )
    spine_items.append('    <itemref idref="about"/>')

    opf_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="en-US">\n'
        '  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">\n'
        f'    <dc:identifier id="bookid">urn:uuid:{book_uuid}</dc:identifier>\n'
        f"    <dc:title>{html.escape(title_smart, quote=False)}</dc:title>\n"
        f'    <dc:creator id="creator">{html.escape(author_smart, quote=False)}</dc:creator>\n'
        '    <meta refines="#creator" property="role" scheme="marc:relators">aut</meta>\n'
        f'    <meta refines="#creator" property="file-as">{html.escape(file_as, quote=False)}</meta>\n'
        "    <dc:language>en-US</dc:language>\n"
        f"    <dc:publisher>{html.escape(PUBLISHER_IMPRINT, quote=False)}</dc:publisher>\n"
        f"    <dc:rights>Copyright © 2026 {html.escape(author_smart, quote=False)}. All rights reserved.</dc:rights>\n"
        f"    <dc:date>{PUB_DATE}</dc:date>\n"
        f"    <dc:description>{html.escape(book_description_plain(), quote=False)}</dc:description>\n"
        "    <dc:subject>Noir Fiction</dc:subject>\n"
        "    <dc:subject>Dark Humor</dc:subject>\n"
        "    <dc:subject>Pulp Crime Fiction</dc:subject>\n"
        f'    <meta property="dcterms:modified">{modified_ts}</meta>\n'
        '    <meta property="schema:accessMode">textual</meta>\n'
        + access_extra
        + 
        '    <meta property="schema:accessModeSufficient">textual</meta>\n'
        '    <meta property="schema:accessibilityFeature">displayTransformability</meta>\n'
        '    <meta property="schema:accessibilityFeature">readingOrder</meta>\n'
        '    <meta property="schema:accessibilityFeature">structuralNavigation</meta>\n'
        '    <meta property="schema:accessibilityFeature">tableOfContents</meta>\n'
        '    <meta property="schema:accessibilityHazard">none</meta>\n'
        f'    <meta property="schema:accessibilitySummary">{access_summary}</meta>\n'
        + cover_meta
        + "  </metadata>\n"
        "  <manifest>\n"
        + "\n".join(manifest_items)
        + "\n  </manifest>\n"
        '  <spine toc="ncx">\n'
        + "\n".join(spine_items)
        + "\n  </spine>\n"
        "</package>\n"
    )
    files["OEBPS/content.opf"] = opf_xml.encode("utf-8")

    # 9. META-INF/container.xml
    container_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">\n'
        "  <rootfiles>\n"
        '    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>\n'
        "  </rootfiles>\n"
        "</container>\n"
    )
    files["META-INF/container.xml"] = container_xml.encode("utf-8")

    # Write deterministic ZIP archive with uncompressed mimetype first
    fixed_dt = (2026, 12, 7, 0, 0, 0)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out_path, "w") as zf:
        mt_info = zipfile.ZipInfo("mimetype", date_time=fixed_dt)
        mt_info.compress_type = zipfile.ZIP_STORED
        zf.writestr(mt_info, b"application/epub+zip")

        for rel_path in sorted(files.keys()):
            zi = zipfile.ZipInfo(rel_path, date_time=fixed_dt)
            zi.compress_type = zipfile.ZIP_STORED if rel_path.endswith(".jpg") else zipfile.ZIP_DEFLATED
            zf.writestr(zi, files[rel_path])


# ---------------------------------------------------------------------------
# 6"x9" KDP Print Paperback Interior PDF Generator (Typst + DeviceGray)
# ---------------------------------------------------------------------------

def generate_typst_source(sections: List[Section], author: str, isbn: str | None) -> str:
    title_smart = smart_typography(BOOK_TITLE)
    author_smart = smart_typography(author)
    title_str = typst_str_escape(title_smart)
    author_str = typst_str_escape(author_smart)
    title_upper = typst_escape(title_smart.upper())
    author_upper = typst_escape(author_smart.upper())

    lines: List[str] = []
    lines.append(f"""\
#set document(
  title: "{title_str}",
  author: "{author_str}",
  date: datetime(year: 2026, month: 12, day: 7),
)

// KDP 6"x9" Paperback Interior — No Bleed
// KDP mins (24-150 pp): inside >= 0.375in, outside/top/bottom >= 0.25in; min rule >= 0.75pt
// Classic 6x9 trade paperback margins: inside 0.85in, outside 0.75in, top 0.82in, bottom 0.82in
#set page(
  width: 6in,
  height: 9in,
  binding: left,
  margin: (
    inside: 0.85in,
    outside: 0.75in,
    top: 0.82in,
    bottom: 0.82in,
  ),
  header-ascent: 0.24in,
  footer-descent: 0.24in,
  header: none,
  footer: none,
)

#set text(
  font: "Noto Serif",
  size: 11pt,
  fill: black,
  lang: "en",
  region: "us",
  hyphenate: true,
  costs: (widow: 1000%, orphan: 1000%),
)

#set par(
  justify: true,
  leading: 0.72em,
  spacing: 0.72em,
  first-line-indent: (amount: 0.25in, all: false),
)

#let title_diamond = box(baseline: -0.14em, rotate(45deg, reflow: true)[#rect(width: 4pt, height: 4pt, fill: black)])
#let dinkus_diamond = box(rotate(45deg, reflow: true)[#rect(width: 4pt, height: 4pt, fill: black)])
#let title_ornament = [— #h(0.55em) #title_diamond #h(0.55em) —]
#let dinkus_ornament = [#dinkus_diamond #h(1.1em) #dinkus_diamond #h(1.1em) #dinkus_diamond]

#let chapter_opener(label_text, title_text, lbl, epigraph: none, do_break: true) = {{
  if do_break {{ pagebreak() }}
  box(height: 0pt, width: 0pt)[#metadata(label_text) #label(lbl) #metadata("opener") <chapter-start>]
  v(0.82in)
  align(center)[
    #if title_text != "" [
      #text(font: "Noto Serif", size: 8.8pt, tracking: 0.18em)[#label_text]
      #v(0.11in)
      #line(length: 0.85in, stroke: 0.75pt + black)
      #v(0.13in)
      #block(width: 82%)[
        #par(justify: false, linebreaks: "optimized", leading: 0.55em, spacing: 0.55em, first-line-indent: 0pt)[
          #text(font: "Noto Serif Display", size: 15pt, weight: "bold", tracking: 0.03em)[#title_text]
        ]
      ]
    ] else [
      #text(font: "Noto Serif Display", size: 16pt, weight: "bold", tracking: 0.12em)[#label_text]
      #v(0.12in)
      #line(length: 0.85in, stroke: 0.75pt + black)
    ]
    #if epigraph != none [
      #v(0.18in)
      #text(font: "Noto Serif", size: 10pt, style: "italic")[#epigraph]
    ]
  ]
  v(0.40in)
}}

// ===========================================================================
// FRONT MATTER (Unnumbered; Recto/Verso Trade Paperback Layout)
// ===========================================================================

// Page 1 (Recto): Half-Title Page
#v(2.3in)
#align(center)[
  #text(font: "Noto Serif Display", size: 18pt, weight: "medium", tracking: 0.12em)[{title_upper}]
  #v(0.14in)
  #line(length: 1.0in, stroke: 0.75pt + black)
]

// Page 2 (Verso): Intentionally blank
#pagebreak()
#v(1fr)

// Page 3 (Recto): Full Title Page (no subtitle — strictly aligned with blank KDP Subtitle)
#pagebreak()
#v(1.85in)
#align(center)[
  #text(font: "Noto Serif Display", size: 28pt, weight: "bold", tracking: 0.08em)[{title_upper}]
  #v(0.28in)
  #title_ornament
  #v(2.85in)
  #text(font: "Noto Serif", size: 13pt, weight: "semibold", tracking: 0.16em)[{author_upper}]
]

// Page 4 (Verso): Copyright Page
#pagebreak()
#v(1fr)
#block(width: 100%)[
  #set text(font: "Noto Serif", size: 8.5pt, fill: black, hyphenate: false)
  #set par(justify: false, leading: 0.65em, spacing: 1.15em, first-line-indent: 0pt)
""")

    for cp in copyright_lines(author_smart, isbn, digital=False):
        lines.append(f"  {render_typst_inline(cp)}\n\n")

    lines.append("""\
]
#v(0.15in)

// Page 5 (Recto): Contents (pure-black wide-spaced dot leaders for effortless eye tracking)
#pagebreak()
#v(0.35in)
#align(center)[
  #text(font: "Noto Serif Display", size: 15pt, weight: "bold", tracking: 0.14em)[CONTENTS]
  #v(0.12in)
  #line(length: 0.85in, stroke: 0.75pt + black)
]
#v(0.26in)
#block(width: 100%)[
  #set text(font: "Noto Serif", size: 9pt, fill: black, hyphenate: false)
  #set par(justify: false, first-line-indent: 0pt, leading: 0.48em, spacing: 0.52em)
""")

    for sec in sections:
        toc_display = typst_escape(sec.toc_title)
        lines.append(
            f'  #box(width: 100%)[{toc_display}#h(0.45em)'
            f'#box(width: 1fr, repeat(gap: 0.45em)[#text(size: 7.5pt)[.]])'
            f'#h(0.45em)#context counter(page).at(<sec-{sec.slug}>).first()]\n'
            f'  #v(0.10em)\n'
        )

    lines.append(f"""\
]

// Ensure Prelude starts cleanly on a Recto (odd) PDF page, numbered Arabic 1
#pagebreak(to: "odd")
#set page(
  header: context {{
    let p = here().page()
    let is_ch_opener = query(<chapter-start>).any(m => m.location().page() == p)
    if is_ch_opener {{ return }}
    set text(font: "Noto Serif", size: 7.8pt, tracking: 0.14em, fill: black)
    if calc.even(p) {{
      align(center)[{author_upper}]
    }} else {{
      align(center)[{title_upper}]
    }}
  }},
  footer: context {{
    set text(font: "Noto Serif", size: 9pt, fill: black)
    align(center)[#counter(page).display("1")]
  }},
)
#counter(page).update(1)
""")

    # Story sections
    for idx, sec in enumerate(sections):
        lbl_str = typst_str_escape(smart_typography(sec.label))
        ttl_str = typst_str_escape(smart_typography(sec.title))
        block_start = 0
        epigraph_typst = None
        if sec.blocks and sec.blocks[0].kind == "subtitle":
            epigraph_typst = render_typst_inline(sec.blocks[0].text)
            block_start = 1

        ep_arg = f"[{epigraph_typst}]" if epigraph_typst else "none"
        do_break = "false" if idx == 0 else "true"
        lines.append(
            f'#chapter_opener("{lbl_str}", "{ttl_str}", "sec-{sec.slug}", epigraph: {ep_arg}, do_break: {do_break})\n'
        )

        body_blocks = sec.blocks[block_start:]

        # Light tail guard: keep only genuine 1-2 line chapter tails (or final line + THE END + tribute)
        # unbreakable so we prevent 1-2 line trailing pages WITHOUT creating multi-line bottom voids.
        has_end_mark = any(b.kind == "end_mark" for b in body_blocks)
        tail_start = len(body_blocks)
        if has_end_mark:
            # Keep only the final prose line ("The lanes stay empty.") + THE END + tribute together
            end_idx = next(i for i, b in enumerate(body_blocks) if b.kind == "end_mark")
            tail_start = max(1, end_idx - 1)
        else:
            tail_chars = 0
            tail_count = 0
            for r_idx in range(len(body_blocks) - 1, 0, -1):
                b = body_blocks[r_idx]
                if b.kind == "dinkus":
                    break
                if b.kind in ("para", "coda_para"):
                    if tail_count >= 2 or (tail_count >= 1 and tail_chars + len(b.text) > 130):
                        break
                    tail_chars += len(b.text)
                tail_start = r_idx
                tail_count += 1
                if tail_chars >= 95 and tail_count >= 2:
                    break

        def emit_block(blk: Block, is_first: bool) -> str:
            if blk.kind == "para":
                rendered = render_typst_inline(blk.text)
                if is_first:
                    return f"#par(first-line-indent: 0pt)[{rendered}]\n\n"
                return f"{rendered}\n\n"
            elif blk.kind == "dinkus":
                # Optically balanced vertical space around standalone diamonds (compensating for coda_para spacing below)
                return '#v(0.28in)\n#align(center)[#dinkus_ornament]\n#v(0.22in)\n\n'
            elif blk.kind == "end_mark":
                return (
                    '#v(0.28in)\n'
                    '#align(center)[#text(font: "Noto Serif", size: 10.5pt, weight: "bold", tracking: 0.24em)[THE END]]\n'
                    '#v(0.16in)\n\n'
                )
            elif blk.kind == "tribute":
                rendered = render_typst_inline(blk.text)
                return (
                    '#align(center)[#block(width: 82%)[#par(justify: false, first-line-indent: 0pt, leading: 0.68em, spacing: 0.68em)['
                    f'#text(size: 9.5pt, style: "italic")[{rendered}]]]]\n\n'
                )
            elif blk.kind == "coda_para":
                rendered = render_typst_inline(blk.text)
                return f"#par(first-line-indent: 0pt, spacing: 1.1em)[{rendered}]\n\n"
            elif blk.kind == "fin":
                return (
                    '#v(0.28in)\n'
                    '#align(center)[#text(font: "Noto Serif", size: 10.5pt, weight: "bold", tracking: 0.28em)[FIN]]\n\n'
                )
            else:
                raise ValueError(f"Unhandled block kind in Typst renderer: {blk.kind!r}")

        first_prose = True
        for b_idx, blk in enumerate(body_blocks):
            if b_idx == tail_start and tail_start < len(body_blocks):
                tail_parts: List[str] = []
                for t_blk in body_blocks[tail_start:]:
                    if t_blk.kind == "para" and not first_prose:
                        rendered = render_typst_inline(t_blk.text)
                        tail_parts.append(f"#par(first-line-indent: (amount: 0.25in, all: true))[{rendered}]\n\n")
                    else:
                        tail_parts.append(emit_block(t_blk, first_prose))
                        if t_blk.kind == "para":
                            first_prose = False
                        elif t_blk.kind == "dinkus":
                            first_prose = True
                tail_above = "1.1em" if body_blocks[tail_start].kind == "coda_para" else "0.72em"
                lines.append(
                    f"#block(breakable: false, width: 100%, above: {tail_above})[\n"
                    + "".join(tail_parts)
                    + "]\n\n"
                )
                break
            else:
                lines.append(emit_block(blk, first_prose))
                if blk.kind == "para":
                    first_prose = False
                elif blk.kind == "dinkus":
                    first_prose = True

    # Back Matter: About the Author (unnumbered, fresh recto page; even total page count for KDP barcode)
    lines.append("""\
// ===========================================================================
// BACK MATTER
// ===========================================================================
#set page(header: none, footer: none)
#pagebreak(to: "odd", weak: true)
#v(1.20in)
#align(center)[
  #text(font: "Noto Serif Display", size: 15pt, weight: "bold", tracking: 0.14em)[ABOUT THE AUTHOR]
  #v(0.12in)
  #line(length: 0.85in, stroke: 0.75pt + black)
]
#v(0.40in)
#block(width: 100%)[
  #set text(hyphenate: false)
  #set par(justify: true, first-line-indent: 0pt, leading: 0.72em, spacing: 1.25em)
""")
    for p in about_author_paragraphs(author_smart):
        lines.append(f"  {render_typst_inline(p)}\n\n")

    lines.append(f"""\
]
#v(1fr)
#align(center)[
  #text(font: "Noto Serif", size: 8pt, style: "italic")[Typeset in Noto Serif · {EDITION_LABEL}]
]
#v(0.2in)

// Blank final verso page so total page count is even and KDP's manufacturing barcode
// prints cleanly on the final verso page without adding extra sheets.
#pagebreak()
#v(1fr)
""")

    return "".join(lines)


def convert_pdf_to_device_gray(raw_pdf: bytes) -> bytes:
    """
    Replace Typst's /ICCBased sGry color space operators (/c0 cs 0 scn, /c0 CS 0 SCN)
    with pure uncalibrated DeviceGray (0 g / 0 G) and prune embedded ICC profiles so
    KDP B&W print RIPs output 100% K-only black with zero CMY separation.
    """
    reader = PdfReader(io.BytesIO(raw_pdf))
    orig_meta = {k: str(v) for k, v in (reader.metadata or {}).items()}
    writer = PdfWriter()
    writer.append(reader)

    fill_re = re.compile(rb"/c0\s+cs\s+([0-9.]+)\s+scn\b")
    stroke_re = re.compile(rb"/c0\s+CS\s+([0-9.]+)\s+SCN\b")

    for page in writer.pages:
        contents = page.get_contents()
        if contents is not None:
            data = contents.get_data()
            new_data = fill_re.sub(rb" \1 g", data)
            new_data = stroke_re.sub(rb" \1 G", new_data)
            if new_data != data:
                stream = DecodedStreamObject()
                stream.set_data(new_data)
                page[NameObject("/Contents")] = writer._add_object(stream)
                page.compress_content_streams()

        res = page.get("/Resources")
        if res is not None:
            res_obj = res.get_object()
            if "/ColorSpace" in res_obj:
                del res_obj[NameObject("/ColorSpace")]

    # Rebuild cleanly via a second PdfWriter so unreferenced ICCBased objects are garbage-collected
    mid_buf = io.BytesIO()
    writer.write(mid_buf)

    clean_reader = PdfReader(io.BytesIO(mid_buf.getvalue()))
    clean_writer = PdfWriter()
    for page in clean_reader.pages:
        clean_writer.add_page(page)
    if orig_meta:
        clean_writer.add_metadata(orig_meta)

    out_buf = io.BytesIO()
    clean_writer.write(out_buf)
    result = out_buf.getvalue()
    assert b"/ICCBased" not in result, "Embedded /ICCBased profile still present after DeviceGray pass!"
    return result


def build_pdf(sections: List[Section], author: str, isbn: str | None, out_path: Path) -> None:
    typ_source = generate_typst_source(sections, author, isbn)
    pdf_bytes, warnings = typst.compile_with_warnings(typ_source.encode("utf-8"))
    if warnings:
        for w in warnings:
            print(f"[typst warning] {w}")
    pdf_bytes = convert_pdf_to_device_gray(pdf_bytes)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(pdf_bytes)


def main() -> None:
    parser = argparse.ArgumentParser(description="Build KDP-ready EPUB and 6x9 print PDF for Sonny's Shining.")
    parser.add_argument("--novel", type=Path, default=DEFAULT_NOVEL, help="Path to NOVEL.md")
    parser.add_argument("--out-dir", type=Path, default=PUBLISH_DIR, help="Output directory")
    parser.add_argument("--author", type=str, default=DEFAULT_AUTHOR, help="Author display name")
    parser.add_argument("--isbn", type=str, default=None, help="Optional KDP-assigned 13-digit paperback ISBN (PDF only)")
    parser.add_argument("--cover", type=Path, default=None, help="Embed this 1600x2560 JPEG as the EPUB cover-image")
    parser.add_argument("--epub-only", action="store_true", help="Build only the EPUB (leave the interior PDF untouched)")
    args = parser.parse_args()

    sections = parse_novel(args.novel)
    total_blocks = sum(len(s.blocks) for s in sections)
    print(f"Parsed {len(sections)} sections ({total_blocks} content blocks) from {args.novel}")

    epub_path = args.out_dir / "sonnys-shining.epub"
    build_epub(sections, args.author, args.isbn, epub_path, cover_jpg=args.cover)
    print(f"Built EPUB: {epub_path} ({epub_path.stat().st_size:,} bytes)")
    if args.epub_only:
        return

    pdf_path = args.out_dir / "sonnys-shining-6x9-interior.pdf"
    build_pdf(sections, args.author, args.isbn, pdf_path)
    print(f"Built PDF:  {pdf_path} ({pdf_path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
