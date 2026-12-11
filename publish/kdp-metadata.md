# Amazon KDP Publishing Package — *Sonny's Shining*

Ready-to-paste metadata, marketing copy, and upload specifications for publishing **Sonny's Shining** on Amazon Kindle Direct Publishing (Kindle eBook + 6"×9" Paperback) at **$0 upfront cost** using KDP's free ISBN.

---

## 1. Core KDP Book Details

- **Book Title:** `Sonny's Shining`
- **Subtitle:** *(leave blank — matches the interior Title Pages verbatim, which display only `Sonny's Shining` and `Michael Hurley`, and avoids subtitle keyword-stuffing rejections. If you add a subtitle to your cover artwork, enter that exact subtitle in KDP so Cover, Title Page, and Metadata match verbatim.)*
- **Author Name:** `Michael Hurley`
  - *Important KDP match rule:* The Author Name entered in KDP must match the Title Page, Copyright Page, and Cover verbatim. If you prefer publishing under `Michael C. Hurley`, regenerate both files before uploading:
    ```bash
    uv run --with typst --with pypdf python3 publish/build.py --author "Michael C. Hurley"
    ```
- **Imprint / Publisher:** `Independently published`
  - *Free KDP ISBN rule:* Selecting KDP's free paperback ISBN automatically assigns and locks the paperback imprint to `Independently published`. For the Kindle eBook, enter `Independently published` or leave the optional Publisher field blank.
- **Edition Number:** *(leave blank — KDP best practice for standalone debut fiction, because Edition Number permanently locks to the paperback ISBN)*
- **Language:** `English`
- **Primary Audience / Content Settings:**
  - **Sexually Explicit Images or Title:** `No` *(KDP asks specifically whether the **cover or interior** contains sexually explicit images or whether the **title/subtitle** contains sexually explicit language. This text-only interior has none—keep your forthcoming eBook and paperback covers free of sexually explicit imagery as well.)*
  - **Reading Age:** *(leave blank — adult categories already keep the book out of children's and teen browse results. Setting `18+` on non-erotica adult fiction is a known KDP pitfall that can trigger Amazon's adult/erotica search-suppression filter and block Amazon Ads.)*
- **AI-Generated Content Disclosure:** Answer truthfully on KDP's publishing form based on how the manuscript and cover were created.

---

## 2. Book Description

> **How to paste into KDP:** KDP's Book Description field defaults to a Rich Text Editor. Click the **`Source` (`<>`)** button in the editor toolbar **before** pasting the HTML below, then click `Source` again to preview the bold and italic formatting (otherwise KDP will display raw `<p>`/`<b>` tags). Alternatively, paste the Plain-Text Preview into the default visual editor and apply bold/italic formatting manually.
>
> **KDP compliance notes:** Uses only KDP-supported HTML tags (`<b>`, `<i>`, `<p>`). Contains zero fabricated reviews/blurbs, zero trademarked comparison titles, zero pricing/promotional claims, and stays well under KDP's 4,000-character limit (1,452 characters with HTML).

### Ready-to-Paste KDP HTML

```html
<p><b>New Year's Eve turns bloody in a heartbeat when Lucy slips out the back of Bertie's Bustling Bubbles and climbs into a white bowling-pin limousine—belonging to Kewpie, the crooked rival who owns half the city.</b></p>

<p>Thirteen minutes to midnight, pro bowler Sonny thought he finally had it all: champagne, confetti, and the redhead of his dreams laughing at his side. Then the bartender whispers in her ear, and she's gone—trailing a giggle into the freezing night.</p>

<p><b>She keeps running. Sonny keeps following.</b></p>

<p>Armed with a ball-shining towel, raw grit, and an obsession that refuses to quit, Sonny tears through eight grindhouse gauntlets of surreal urban mayhem: a dive bar, a back-alley commercial kitchen guarded by a talking mouse piloting a giant crab, a deranged tenement's fire escape, a red-lit leather-and-cages parlor, an underground dance club, a mobbed-up chop shop, moonlit docks, and a floating pleasure yacht with bowling lanes on deck.</p>

<p>But Lucy never asked to be rescued. As the body count climbs in cartoonishly brutal fashion, Sonny has to face an uglier truth: the line between devoted hero and unstoppable monster is narrower than a bowling lane, and some victories cost more than any trophy is worth.</p>

<p><i>A fast, one-sitting pulp-noir novella—a blood-soaked beat-em-up fever dream of dark humor, absurd boss fights, and over-the-top grindhouse carnage with a gut-punch ending.</i></p>
```

### Plain-Text Preview

**New Year's Eve turns bloody in a heartbeat when Lucy slips out the back of Bertie's Bustling Bubbles and climbs into a white bowling-pin limousine—belonging to Kewpie, the crooked rival who owns half the city.**

Thirteen minutes to midnight, pro bowler Sonny thought he finally had it all: champagne, confetti, and the redhead of his dreams laughing at his side. Then the bartender whispers in her ear, and she's gone—trailing a giggle into the freezing night.

**She keeps running. Sonny keeps following.**

Armed with a ball-shining towel, raw grit, and an obsession that refuses to quit, Sonny tears through eight grindhouse gauntlets of surreal urban mayhem: a dive bar, a back-alley commercial kitchen guarded by a talking mouse piloting a giant crab, a deranged tenement's fire escape, a red-lit leather-and-cages parlor, an underground dance club, a mobbed-up chop shop, moonlit docks, and a floating pleasure yacht with bowling lanes on deck.

But Lucy never asked to be rescued. As the body count climbs in cartoonishly brutal fashion, Sonny has to face an uglier truth: the line between devoted hero and unstoppable monster is narrower than a bowling lane, and some victories cost more than any trophy is worth.

*A fast, one-sitting pulp-noir novella—a blood-soaked beat-em-up fever dream of dark humor, absurd boss fights, and over-the-top grindhouse carnage with a gut-punch ending.*

---

## 3. Seven KDP Backend Keywords

Each phrase is strictly under KDP's 50-character limit, complements Section 4's categories without repeating them, contains zero title/author overlap, zero cross-box duplicates, zero trademarked titles or brands, and zero subjective promotional claims:

1. `pulp grindhouse vigilante revenge novella` *(41 chars)*
2. `bizarro absurdist surreal black comedy cult` *(43 chars)*
3. `retro arcade beat em up action gauntlet` *(39 chars)*
4. `splatterpunk ultraviolent bloody mayhem gore` *(44 chars)*
5. `antihero obsession toxic love tragic betrayal` *(45 chars)*
6. `bowling underdog corrupt rival urban underworld` *(47 chars)*
7. `new years eve one night chase short read` *(40 chars)*

---

## 4. Two Suggested KDP Categories

Amazon KDP uses its storefront category picker (configured separately for Kindle eBook and Paperback; exact leaf labels occasionally vary slightly between the two pickers—confirm directly in the KDP Step 1 dropdown). Select these two primary placements:

1. **Primary Category — Noir / Crime:**
   - *Kindle eBook picker:* `Mystery, Thriller & Suspense › Crime Fiction › Noir` *(or `Mystery, Thriller & Suspense › Mystery › Noir`)*
   - *Paperback picker:* `Mystery, Thriller & Suspense › Mystery › Noir` *(or `Mystery, Thriller & Suspense › Thrillers & Suspense › Crime`)*
   - *Verified BISG BISAC reference:* `FIC062000` — `FICTION / Noir` *(related: `FIC050000` — `FICTION / Crime`)*
2. **Secondary Category — Dark Humor:**
   - *Kindle eBook & Paperback pickers:* `Literature & Fiction › Humor & Satire › Dark Humor`
   - *Verified BISG BISAC reference:* `FIC060000` — `FICTION / Humorous / Dark Humor`

*(Optional 3rd KDP slot: Amazon KDP permits up to three category placements per format. If you want to fill the third slot, choose `Mystery, Thriller & Suspense › Mystery › Hard-Boiled` — BISAC `FIC022010` `FICTION / Mystery & Detective / Hard-Boiled` — or `Literature & Fiction › Humor & Satire › Satire` — BISAC `FIC052000` `FICTION / Satire`.)*

---

## 5. Upload Files & Technical Settings

### Kindle eBook (`publish/sonnys-shining.epub`)

- **Format:** Reflowable EPUB 3.0 with EPUB 2 NCX fallback, interactive TOC, DPUB-ARIA landmarks, accessibility metadata, and Dark/Sepia Mode safe CSS
- **Validation:** Verified with W3C EPUBCheck 5.4.0 (0 fatals, 0 errors, 0 warnings)
- **ISBN:** Not required for Kindle eBooks (Amazon assigns a free ASIN upon publication; never enter a paperback ISBN on the eBook)
- **DRM:** Optional (Author choice; $0 either way)
- **eBook Cover:** Upload `publish/sonnys-shining-ebook-cover.jpg` in KDP Step 2 (`1600 × 2560 px`, RGB JPEG with sRGB ICC, 300 DPI). The same image is embedded in the EPUB as its `cover-image`, with no separate HTML cover page per Amazon KPG. It's rebuilt by `publish/build_covers.py` from the canonical `art/reference/` plates.

### Paperback Interior (`publish/sonnys-shining-6x9-interior.pdf`)

- **Trim Size:** `6" × 9"` (`432 × 648 pts`, exact across all 82 pages)
- **Page Count:** `82` pages (even page count with final blank verso for KDP's manufacturing barcode; clears KDP's 24-page paperback minimum and 79-page spine-text minimum)
- **Interior Type:** `Black & white interior with cream paper` *(recommended for fiction; white paper also supported)*
- **Bleed Setting:** `No Bleed`
- **Margins:** Mirrored recto/verso (`0.85"` inside gutter, `0.75"` outside, `0.82"` top/bottom; all glyphs including running headers and folios stay strictly inside safe zones, well above KDP minimums of `0.375"` inside and `0.25"` exterior)
- **Print Press Specs:** Pure uncalibrated `DeviceGray` K-only black (`0% C / 0% M / 0% Y`, zero embedded ICC profiles), `0.75 pt` minimum rule thickness, `Noto Serif` & `Noto Serif Display` (SIL OFL 1.1, 100% embedded)
- **ISBN ($0 cost):** Choose **"Get a free KDP ISBN"** in KDP Paperback Content Setup.
  - *Scope note:* A free KDP ISBN locks the imprint to `Independently published` and can only be used on Amazon KDP (not IngramSpark or Lulu).
  - The interior copyright page already prints `"Paperback Edition — Published with a KDP-assigned ISBN (see back cover)."` and is upload-ready as-is.
  - Optional: Once KDP displays your assigned 13-digit paperback ISBN in Step 2, you can imprint that exact number onto the **paperback PDF only** (never injected into the EPUB) and rebuild before submitting:
    ```bash
    uv run --with typst --with pypdf python3 publish/build.py --isbn "979-8-XXXXXXXXX-X"
    ```
- **Paperback Wraparound Cover Dimensions (82 pages, 6"×9" + 0.125" bleed):**
  - *Cream paper* (`0.0025"`/page): spine width = `0.205"` → full wraparound PDF = **`12.455" × 9.250"`**
  - *White paper* (`0.002252"`/page): spine width = `0.185"` → full wraparound PDF = **`12.435" × 9.250"`**
  - *Narrow-spine decision (82 pages):* KDP requires `0.0625"` clearance on each side of the spine, which leaves only about `0.080"` (cream) or `0.060"` (white) for spine text. So the custom cover PDFs **omit spine text**, and the parchment ground runs continuously across the fold.
  - *Ready-made cover PDFs (built and verified):* `publish/sonnys-shining-paperback-cover-cream.pdf` (12.455" × 9.250") and `publish/sonnys-shining-paperback-cover-white.pdf` (12.435" × 9.250").
    - Single page, MediaBox plus a 0.125" TrimBox.
    - One flattened 300 ppi RGB art layer with live text in embedded OFL fonts (Londrina Solid, Old Standard TT).
    - The lower-right back-cover barcode box (`2.0" × 1.2"`, inset `0.25"` from the spine fold and bottom trim) is left blank so KDP can stamp the ISBN barcode.
    - Upload the PDF that matches the paper you choose.
    - Full click path: `publish/KDP-UPLOAD-CHECKLIST.md`.

---

## 6. Pre-Christmas 2026 Zero-Cost Launch Checklist

1. **Cost:** $0 upfront (KDP account, tax interview, KDP ISBN, KDP Print Previewer, and KDP Cover Creator are all free).
2. **Covers (done):** `publish/sonnys-shining-ebook-cover.jpg` (eBook) and `publish/sonnys-shining-paperback-cover-cream.pdf` / `-white.pdf` (paperback). They're built from `art/reference/` by `publish/build_covers.py` and verified by `publish/check_covers.py`.
3. **Upload immediately (target Dec 7–10, 2026):** Complete KDP's free tax and bank setup first, then upload `publish/sonnys-shining.epub` and `publish/sonnys-shining-6x9-interior.pdf` and approve both in KDP's online Previewer. Do **not** wait until mid-December:
   - *Review queue:* Standard review is 24–72 hours, but first-time KDP accounts and December Q4 queues can take **up to 5–6+ business days** (plus another 72 hours if any cover fix is needed).
   - *Kindle eBook:* Available for instant digital gifting the moment it goes live.
   - *Retail paperbacks:* Aim to be live by **Dec 12–15, 2026** so US Prime retail paperback orders print and deliver before December 25.
   - *Proof & author copies warning:* KDP proof copies and discounted author copies are non-Prime and sit behind retail orders in Q4 print queues—expect **2–4+ weeks** in December (likely January arrival). If you want physical gift copies in hand before Christmas, order regular **Prime retail copies** as soon as the listing goes live instead of waiting on author copies.
4. **Pricing & 2025–2026 KDP Royalties (82 B&W pages):**
   - *Paperback print cost:* Exact US flat printing cost for 24–108 B&W pages is **`$2.30`** (minimum list price **`$4.60`** at 50% royalty, or **`$5.75`** if Expanded Distribution at 40% is enabled).
   - *Important `$9.99` paperback royalty cliff:* Under KDP's June 2025 paperback royalty structure, US paperbacks priced at **`$9.98` or below earn 50% royalty**, while **`$9.99` and above earn 60% royalty**:
     - At `$7.99` (50%): `$7.99 × 0.50 − $2.30 =` **`$1.70`** royalty (strong reader value for an ~11.9k-word / 82-page novella)
     - At `$9.98` (50%): `$9.98 × 0.50 − $2.30 =` **`$2.69`** royalty *(worst price point—avoid)*
     - At `$9.99` (60%): `$9.99 × 0.60 − $2.30 =` **`$3.69`** royalty *(jumps $1.00/copy at the 60% tier)*
   - *Kindle eBook royalty:* The **70% royalty** band on Amazon.com runs **`$2.99–$12.99`** minus a `$0.15/MB` delivery fee (roughly `$0.08–$0.25` once your front cover image is added to this ~64 KB text-only EPUB). **`$2.99`** is the sweet spot for an ~11.9k-word novella (~`$1.85–$2.00` net royalty per copy).
