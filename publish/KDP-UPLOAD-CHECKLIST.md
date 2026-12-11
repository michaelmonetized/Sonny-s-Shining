# KDP Upload Checklist: *Sonny's Shining*

**Status (2026-12-11):** Every file is built and checked locally, and nothing has been uploaded. Amazon KDP requires Michael to sign in himself (Amazon account password, two-step verification, and possibly a CAPTCHA). The automation stops here, before any login. **Cost: $0.** KDP account, free ISBN, Previewer, and publishing are all free. Do not order proofs or author copies unless you actually want to pay for them.

## Files to upload

| KDP step | File | Spec |
|---|---|---|
| Kindle eBook → Manuscript | `publish/sonnys-shining.epub` | EPUB 3, cover embedded, EPUBCheck 5.4.0: 0 errors / 0 warnings |
| Kindle eBook → Cover (upload your own) | `publish/sonnys-shining-ebook-cover.jpg` | 1600 × 2560 px, RGB JPEG with sRGB ICC, 300 DPI, about 1 MB |
| Paperback → Manuscript | `publish/sonnys-shining-6x9-interior.pdf` | 6 × 9 in, 82 pages, **No Bleed**, black & white |
| Paperback → Cover (upload a print-ready PDF) | `publish/sonnys-shining-paperback-cover-cream.pdf` **or** `…-white.pdf` | One page, 300 ppi art, fonts embedded, barcode area left blank |

> [!IMPORTANT]
> The cover PDF has to match the paper you pick in Paperback Step 2. The spine width depends on the paper.
> - **Black & white interior, cream paper:** upload `sonnys-shining-paperback-cover-cream.pdf` (12.455 × 9.250 in, spine 0.205 in). This is the recommended choice for fiction.
> - **Black & white interior, white paper:** upload `sonnys-shining-paperback-cover-white.pdf` (12.435 × 9.250 in, spine 0.185 in).

## Who does what

### Michael has to do these himself (sign-in, legal, and money)
1. Sign in at <https://kdp.amazon.com> with your Amazon account and complete two-step verification or any CAPTCHA. Agents never do this step.
2. If the account is new, finish **Account → Tax Information** (W-9 interview) and **Getting Paid** (bank account). This is free and needed for royalties. Publishing works before it, but payouts don't.
3. Answer the **AI-generated content** question truthfully, for text and for images. The cover art comes from the project's reference plates in `art/reference/`.
4. Paperback Step 2: click **"Get a free KDP ISBN"**. This permanently assigns the ISBN and the "Independently published" imprint.
5. Approve both previews: the Kindle Previewer for the eBook and the Print Previewer for the paperback.
6. Set prices and territories, then click **Publish**. That is a deliberate final human action.

### Already done in this repo
- Metadata ready to paste: `publish/kdp-metadata.md` (title, author, description HTML, 7 keywords, categories, prices).
- Covers built reproducibly from the canonical art with `publish/build_covers.py`, and checked with `publish/check_covers.py`.

## Click path (about 20 minutes)

### Kindle eBook
1. **Bookshelf → + Create → Kindle eBook.**
2. **Details:**
   - Language English.
   - Title `Sonny's Shining`, Subtitle blank, Series blank, Edition blank.
   - Author `Michael Hurley`. It must match the cover and title page exactly.
   - Description: the HTML from `kdp-metadata.md` §2, pasted in **Source** mode.
   - Publishing rights: *I own the copyright*.
   - The 7 keywords from §3, and the categories from §4.
   - Sexually explicit: No. Reading age: leave blank.
   - Pre-order: *release now*.
3. **Content:**
   - Manuscript: upload `sonnys-shining.epub`. DRM is your choice.
   - Cover: *Upload a cover you already have* → `sonnys-shining-ebook-cover.jpg`.
   - AI disclosure: answer as described above.
   - **Launch Previewer** and check the cover, the TOC, and a few chapters.
   - ISBN: leave blank (Amazon assigns an ASIN).
4. **Pricing:**
   - KDP Select is optional.
   - Territories: Worldwide.
   - Royalty: 70%.
   - US price **$2.99**, and let KDP fill in the other marketplaces.
5. Michael clicks **Publish Your Kindle eBook**.

### Paperback
1. **Bookshelf → + Create → Paperback**, or "Create paperback" on the eBook's row to carry the details across.
2. **Details:** the same as the eBook.
3. **Content:**
   - ISBN: **Get a free KDP ISBN**.
   - Publication date: blank.
   - Print options:
     - *Black & white interior* with **cream** paper. If you pick white paper, use the white cover PDF.
     - Trim **6 × 9 in**.
     - Bleed **No Bleed** (this is about the interior; the cover PDF already includes its own 0.125 in bleed).
     - Cover finish: **Matte** or Glossy, your choice.
   - Manuscript: upload `sonnys-shining-6x9-interior.pdf`.
   - Cover: **Upload a print-ready PDF cover** → the matching cream or white PDF.
     - Leave "Barcode" unchecked. KDP prints the ISBN barcode in the blank 2 × 1.2 in area at the lower right of the back cover. The Print Previewer draws its own barcode-area overlay there; that is expected, not an error. Also confirm Bertie's toes and Sonny's glove sit inside the trim guides.
   - AI disclosure as above.
   - **Launch Print Previewer** and confirm there are no errors. Expect the spine guides to show an empty spine; that's intentional, because 82 pages leaves under 0.08 in of usable spine.
4. **Pricing:**
   - Worldwide.
   - US **$9.99** (60% tier) or $7.99 (50%). See `kdp-metadata.md` §6.
   - Expanded Distribution is optional.
5. Michael clicks **Publish Your Paperback Book**.

## Known caveats
- **Color shift:** KDP converts RGB print covers to CMYK. Burgundy and the parchment ground will print a little duller than they look on screen. That's normal, and there's nothing to fix.
- **Review time:** expect 24–72 hours, possibly longer for a new account in December. For Prime delivery before Christmas, get the paperback live by about Dec 15–18 and order retail copies once it's live. Proof copies ship slower.
- **Spine text:** deliberately omitted. If you later want spine text, it needs at least 0.0625 in of clearance on each side, and 82 pages doesn't leave room for that.
- **No changes after review:** after you click Publish, any change to the files sends the book back through review.

## Rebuild or verify (local only, no CI)
```bash
cd ~/Projects/Sonny-s-Shining
uv run -q --with typst==0.15.2 --with pypdf==7.3.1 --with pillow==13.0.0 --with numpy==2.5.5 --with scipy==1.18.1 \
  python3 publish/build_covers.py --proof     # covers + EPUB (interior PDF untouched); proofs -> publish/_proof/
uv run -q --with typst==0.15.2 --with pypdf==7.3.1 --with pillow==13.0.0 --with numpy==2.5.5 --with scipy==1.18.1 \
  python3 publish/check_covers.py             # needs: brew install poppler ghostscript openjdk + EPUBCheck 5.4.0 jar
```
