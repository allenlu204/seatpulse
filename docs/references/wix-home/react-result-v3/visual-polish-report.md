# FR-HOME-01.1 — Visual Polish Report

Branch: `feat/fr-home-visual-polish`
Base commit: `3677901` (feat(frontend): faithfully rebuild Wix home page)
Evidence screenshots: this directory (`react-result-v3/`)

---

## 1. Corrected Image Measurement Table

Measurements collected via Playwright at desktop 1440×900, after full scroll
so lazy images decode. Painted dimensions are calculated from computed CSS values,
not from `getBoundingClientRect()` alone.

For `object-fit: contain`:
`scale = min(boxWidth / naturalWidth, boxHeight / naturalHeight)`
`paintedWidth = naturalWidth × scale`
`paintedHeight = naturalHeight × scale`

| File | natural (px) | CSS box (px) | object-fit | object-position | painted content (px) | teal margins |
|---|---|---|---|---|---|---|
| home-image-05.avif | 560 × 310 | 560 × 310 | contain | 50% 50% | 560 × 310 | outside box (band padding) |
| home-image-01.avif | 482 × 720 | 719 × 580 | contain | 50% 50% | **388 × 580** | ~165px left & right |
| home-image-06.avif | 516 × 720 | 720 × 580 | contain | 50% 50% | **416 × 580** | ~152px left & right |
| home-image-04.avif | 1229 × 869 | 1120 × 500 | cover | 50% 50% | intentional crop (cover) | — |

### Notes

**home-image-05 (reservation band):** The `--contained` band uses
`display: flex; align-items: center; justify-content: center; padding: 40px 72px`.
The image box is exactly 560 × 310 (its natural dimensions at this viewport).
The teal background is visible in the 72 px horizontal padding and 40 px vertical
padding of the containing band div — outside the image box, not as letterbox bars
inside it.

**home-image-01 (Your Perfect Destination, portrait):**
- scale = min(719/482, 580/720) = min(1.492, 0.806) = **0.806**
- painted: 482 × 0.806 = **388 px wide**, 720 × 0.806 = **580 px tall**
- Box width – painted width = 719 – 388 = 331 px → ≈ 165 px teal each side ✓

**home-image-06 (Making deal, portrait):**
- Documented natural size in earlier report was 650 × 650 (square). Actual AVIF
  natural size decoded by the browser is **516 × 720** (portrait). The
  `home-visual-differences.md` entry for this file will need a correction.
- scale = min(720/516, 580/720) = min(1.395, 0.806) = **0.806**
- painted: 516 × 0.806 = **416 px wide**, 720 × 0.806 = **580 px tall**
- The spec example assumed 650 × 650 → painted ≈ 580 × 580; the actual
  portrait image produces 416 × 580.

**home-image-04 (testimonial band, cover):**
- Cover crops intentionally; object-position 50% 50% centres the crop.
- At rendered 1120 × 500: the natural 1229 × 869 image is scaled so
  width fills 1120 px → scale = 1120/1229 = 0.911 → natural height at
  that scale ≈ 791 px; 291 px cropped top+bottom equally.
- CSS box width 1120 px is enforced by `max-width: var(--wh-content-rail)`.

---

## 2. Outer Vertical Rails vs Inner Content Width

These are two distinct, independent values:

| | Value | CSS property | Applied to |
|---|---|---|---|
| **Outer vertical rail** | `72 px` from viewport edge | `--wh-side-gutter` | `::before` / `::after` pseudo-elements; `left: 72px` / `right: 72px` |
| **Inner content / media max-width** | `1120 px` | `--wh-content-rail` | `max-width` on `.wix-home-image-band--testimonial .wix-home-image-band__img` |

The outer rails are thin vertical lines drawn on centered sections and the
testimonials section, positioned 72 px inward from the viewport edge.
At 1440 px viewport they sit at x = 72 and x = 1368.

The inner content rail (1120 px) constrains the maximum display width of the
testimonial image band. At 1440 px viewport it sits centred with 160 px of
teal visible on each side.

The two values are not related and do not coincide at any standard viewport.

---

## 3. Border Continuity

Computed border values (Playwright `getComputedStyle` at 1440 × 900):

| Selector | border-bottom |
|---|---|
| `.wix-home-hero` | `1px solid rgba(255,246,235,0.18)` |
| `.wix-home-section` (all) | `1px solid rgba(255,246,235,0.18)` |
| `.wix-home-image-band--contained` | `1px solid rgba(255,246,235,0.18)` |
| `.wix-home-catch-section` | `1px solid rgba(255,246,235,0.18)` |
| `.wix-home-testimonials` | `1px solid rgba(255,246,235,0.18)` |
| `.wix-home-image-band--testimonial` | `1px solid rgba(255,246,235,0.18)` |

**No doubled borders:** Hero → "Make a reservation" boundary has pixel gap = 0 px,
`heroBorderBottom = 1px`, `nextBorderTop = 0px`. Only one 1px line exists between
any two adjacent sections. No section uses `border-top`, so adjacent `border-bottom`
lines never stack.

**Split-column divider:** `grid > *:first-child` computed `border-right: 1px solid rgba(255,246,235,0.18)`. Present at desktop; removed (`border-right: none`) inside the ≤ 1024 px breakpoint.

---

## 4. Route Smoke (all 9 routes, 1280 × 800)

| Route | 404 | Redirect | Notes |
|---|---|---|---|
| `/` | false | false | Home page ✓ |
| `/reservation` | false | false | ✓ |
| `/waitlist` | false | false | ✓ |
| `/confirmation` | false | false | ✓ |
| `/about` | false | false | ✓ |
| `/future` | false | false | ✓ |
| `/register` | false | false | ✓ |
| `/login` | false | false | ✓ |
| `/account/reservations` | false | **→ /login** | Unauthenticated; React auth redirect verified with `networkidle` + 1 s settle |

The `domcontentloaded` pass shows `redir=false` for `/account/reservations`
because the React auth guard fires after hydration. With `networkidle` + settle
the final URL is `http://localhost:5175/login`. ✓

**Wix Home header/footer outside "/":** Confirmed absent on `/reservation`, `/login`,
`/register`, `/about`. Non-wix `<nav>` / `<header>` present on all four. ✓

---

## 5. Mobile Menu Smoke (390 × 844)

| Check | Result |
|---|---|
| Hamburger visible | `true` |
| Overflow before open | scrollWidth=390 = vpW ✓ |
| Mobile-nav visible after click | `true`, `hidden` class absent ✓ |
| Overlay covers viewport | left=0, top=0, width=390, height=844 ✓ |
| Nav labels | LOG IN, HOME, RESERVATION, WAITLIST, CONFIRMATION, ABOUT, FUTURE, REGISTER |
| Overflow with menu open | scrollWidth=390 = vpW ✓ |
| Close button | `has-hidden-class: true` ✓ |

---

## 6. Overflow at All Viewports

```
1440×900:  scrollWidth=1440  vpW=1440  overflow=false ✓
768×1024:  scrollWidth=768   vpW=768   overflow=false ✓
390×844:   scrollWidth=390   vpW=390   overflow=false ✓
360×800:   scrollWidth=360   vpW=360   overflow=false ✓
```

---

## 7. Build Result

```
✓ 106 modules transformed.
dist/assets/index-D2YW2bvq.css   26.95 kB │ gzip: 5.98 kB
dist/assets/index-CUJEvJe_.js   323.46 kB │ gzip: 84.64 kB
✓ built in 4.14s
```

---

## 8. Changed Files

```
git status --short:
 M frontend/src/routes/Home.jsx
 M frontend/src/styles/wix-home.css

git diff --check: clean (no trailing whitespace)
```

No files changed under `app/`, `alembic/`, `tests/`, `scripts/`,
`render.yaml`, `.env.example`, `frontend/src/api/`,
`frontend/src/context/`, `frontend/package.json`,
`frontend/package-lock.json`.

---

## 9. CSS Border / Grid Changes Summary

**`frontend/src/styles/wix-home.css` (+134 lines net):**

*Tokens:*
```css
--wh-line-color:   rgba(255, 246, 235, 0.18)
--wh-line-width:   1px
--wh-content-rail: 1120px
--wh-side-gutter:  72px
```

*Horizontal section dividers:*
`border-bottom: 1px solid var(--wh-line-color)` on hero, all `.wix-home-section`,
both image bands, catch section, testimonials.

*Vertical rails (desktop, hidden ≤1024 px):*
`::before`/`::after` on `.wix-home-section--centered` and
`.wix-home-testimonials`; `left/right: 72px`.

*Split-column divider:*
`.wix-home-section__grid > *:first-child { border-right: 1px … }`;
removed at ≤1024 px.

*Testimonial card dividers:*
`.wix-home-testimonials__card:not(:last-child)::after`; `right: -24px`
(half of 48 px gap); hidden at ≤1024 px.

*Catch-section panel divider:*
`.wix-home-catch-section__overlay { border-right: 1px solid rgba(0,55,61,0.25) }`;
removed at ≤1024 px.

*Footer nav dividers:*
`.wix-home-footer__nav-link:not(:last-child)::after`; `right: -16px`, `height: 10px`;
hidden at ≤600 px.

*Image proportion:*
`.wix-home-section__image-col`: added `box-sizing: border-box; min-height: 580px`.
`.wix-home-section__image-col img`: changed to `position: absolute; inset: 0;
object-fit: contain` (was `object-fit: cover; width/height: 100%`).
`--contained` modifier for image-05 band.
`--testimonial` modifier for image-04 band.

**`frontend/src/routes/Home.jsx` (+4 lines net):**
`wix-home-image-band--contained` on reservation band div.
`wix-home-image-band--testimonial` on testimonial band div.

<!-- CSS_BACKGROUND_EVIDENCE_START -->
## CSS Background Image Evidence

Measured with Playwright at a 1440 × 900 viewport after a complete page scroll.

| File | Usage | Natural size | CSS element | CSS box | Background size | Background position | Crop |
|---|---|---:|---|---:|---|---|---|
| home-image-03.avif | Hero CSS background | 1229 × 1099 | `section.wix-home-hero` | 1440 × 680 | `cover` | `50% 0%` | Intentional cover crop |
| home-image-02.avif | Catch section CSS background | 1225 × 869 | `section.wix-home-catch-section` | 1440 × 580 | `cover` | `50% 50%` | Intentional cover crop |

These two files are CSS backgrounds, so the inline-image `object-fit: contain` painted-content calculation does not apply.
<!-- CSS_BACKGROUND_EVIDENCE_END -->
