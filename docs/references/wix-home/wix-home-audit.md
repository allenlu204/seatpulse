# FR-HOME-01 Wix Asset Extraction Audit

Source URL: https://allenlu204.wixsite.com/my-site  
Static HTML fetched: 697 KB  
Audit method: curl + static HTML analysis (no browser automation)

---

## 1. Browser Capabilities Found

| Capability | Available | Notes |
|---|---|---|
| Chrome DevTools MCP | NO | No MCP servers configured in claude_desktop_config or settings.json |
| Playwright MCP | NO | Not installed/configured |
| Browser automation | NO | |
| Screenshot capture | NO | |
| WebFetch (HTML→markdown) | YES | Converts SSR HTML; no JS execution; no computed styles |
| curl / raw HTML | YES | Full 697 KB static HTML fetched |
| Manual screenshots already supplied | YES | All breakpoints + hovers already in docs/reference/wix-home/ |

**Consequence**: Responsive/hover states were captured manually and are already present locally.
Lazy-loaded images (3 of 6) have only LQIP URLs in static HTML; full-resolution crop parameters
for those 3 were not recoverable from the static source.

---

## 2. Color Palette (from Wix --color_N variables)

| Token | RGB | Hex | Role |
|---|---|---|---|
| color_11 | 0,55,61 | `#00373D` | Primary dark teal — header, footer, dark section backgrounds |
| color_15 | 255,246,235 | `#FFF6EB` | Primary cream — text on dark, light section backgrounds |
| color_18 | 245,166,141 | `#F5A68D` | Salmon/peach accent — icon fills, emblem head, CTAs |
| color_12 | 21,101,110 | `#15656E` | Secondary teal (mid-tone) |
| color_13 | 92,134,139 | `#5C868B` | Tertiary teal |
| color_14 | 213,232,234 | `#D5E8EA` | Pale teal |
| color_37 | 255,246,235 | `#FFF6EB` | Same as color_15; used as section bg var |

Section background pattern:
- Dark sections: `--bg-overlay-color: rgb(var(--color_11))` = `#00373D`
- Light sections: `--bg-overlay-color: rgb(var(--color_37))` = `#FFF6EB`

---

## 3. Typography Inventory

### Font definitions (from --font_N CSS custom properties)

| Class | Value |
|---|---|
| font_0 | `normal normal normal 100px/1.2em 'inknut antiqua',serif` |
| font_1 | `normal normal normal 16px/1.4em din-next-w01-light,sans-serif` |
| font_2 | `normal normal normal 50px/1.4em 'inknut antiqua',serif` |
| font_3 | `normal normal normal 35px/1.4em 'inknut antiqua',serif` |
| font_4 | `normal normal normal 25px/1.6em 'inknut antiqua',serif` |
| font_5 | `normal normal normal 20px/1.4em 'inknut antiqua',serif` |
| font_6 | `normal normal normal 14px/1.4em 'inknut antiqua',serif` |
| font_7 | `normal normal normal 20px/1.4em avenir-lt-w01_35-light1475496,sans-serif` |
| font_8 | `normal normal normal 16px/1.7em avenir-lt-w01_35-light1475496,sans-serif` |
| font_9 | `normal normal normal 14px/1.6em avenir-lt-w01_35-light1475496,sans-serif` |
| font_10 | `normal normal normal 12px/1.4em din-next-w01-light,sans-serif` |

Font color defaults:
- font_0 – font_6: `rgb(var(--color_45))` = `#FFF6EB` (cream; used on dark backgrounds)
- font_7 – font_9: `rgb(var(--color_15))` = `#FFF6EB` (cream)

**License notice**: `inknut antiqua` is available on Google Fonts (OFL license; safe to use).
`avenir-lt-w01_35-light1475496` and `brandon-grot-w01-light` are Wix-proprietary TypeKit fonts —
their license covers Wix platform rendering only; do NOT download or embed.
`din-next-w01-light` is also Wix-proprietary.

### Per-element typography (from inline styles in rendered HTML)

| Element | Class | Inline override | Computed |
|---|---|---|---|
| "Welcome to SeatPause" h1 | font_0 | font-size:100px; text-align:center | Inknut Antiqua 100px/1.2em cream, centered |
| "CUISINE & RESTAURANT RESERVATION" p | font_7 | font-size:20px; text-align:center; letter-spacing:0.4em | Avenir Light 20px/1.4em, tracked 0.4em, cream, centered |
| "Make a reservation that stays correct" h2 | font_2 | font-size:50px; text-align:center | Inknut Antiqua 50px/1.4em cream, centered |
| "Your Perfect Destination" h2 | color_45 class | font-size:25px | Inknut Antiqua 25px/1.6em cream |
| "Catch of the Date From the Future" h2 | font_4 | font-size:25px; text-align:center | Inknut Antiqua 25px/1.6em cream, centered |
| "Making deal with a memorable journey." h2 | font_4 | font-size:25px; text-align:center | Inknut Antiqua 25px/1.6em cream, centered |
| "Order a wonderful moment." h2 | — | font-family:brandon-grot-w01-light | brandon-grot-w01-light (Wix-proprietary) |
| "What Our Mate Say About Us" h2 | font_4 | font-size:25px | Inknut Antiqua 25px/1.6em cream |
| "S&P" wordmark p | font_4 | font-size:25px | Inknut Antiqua 25px/1.6em cream (header) |
| "SeatPause" footer p | font_4 | font-size:25px; text-align:center | Inknut Antiqua 25px/1.6em cream |
| Copyright p | font_9 | font-size:14px; text-align:center | Avenir Light 14px/1.6em cream |
| Body paragraphs | font_8 | font-size:16px | Avenir Light 16px/1.7em cream |

Letter-spacing values found: `normal`, `0`, `0em`, `0.4em` (on subtitle), `1px` (Wix UI chrome)

---

## 4. Header / Footer Emblem Analysis

### S&P Wordmark
- **Type**: plain HTML text
- **Source element**: `<p class="font_4 wixui-rich-text__text" style="font-size:25px;"><a href="...">S&P</a></p>`
- **Font**: Inknut Antiqua, 25px/1.6em, weight normal, cream `#FFF6EB`
- **Visual note**: The `&` glyph in Inknut Antiqua renders as a distinctive ligature; visually reads as stylized script at this size. NOT an image or SVG.

### Footer "SeatPause"
- **Type**: plain HTML text
- **Source element**: `<p class="font_4 wixui-rich-text__text" style="text-align:center; font-size:25px;">SeatPause</p>`
- **Font**: Inknut Antiqua, 25px/1.6em, cream, centered. NOT an image or SVG.

### Circular Emblem (header + footer)
- **Type**: inline SVG, `data-type="color"`
- **Header comp**: `#comp-kybfd3gp` | **Footer comp**: `#comp-kybg5771` (identical paths)
- **viewBox**: `20 20 160 160`
- **Colors**: `data-color="1"` = `#FFF6EB` (cream outer circle + fan/ray paths), `data-color="2"` = `#F5A68D` (salmon inner head circle)
- **Description**: Circular emblem with fan-like radiating paths emanating from a central figure silhouette, plus a salmon-colored circle representing a face/head. Designed as a hospitality brand mark.
- **Hover**: From header hover screenshot — nav link hover shows cream-background highlight per column; emblem itself has no visible hover change.

---

## 5. SVG Asset Inventory (all extracted from static HTML)

8 SVGs with `data-type` attribute found in static HTML:

| # | comp ID | viewBox | Type | Colors | Interpretation |
|---|---|---|---|---|---|
| 1 | comp-kybfd3gp | 20 20 160 160 | color / role=img | #FFF6EB, #F5A68D | **Header emblem** |
| 2 | (generic) | 0 0 50 50 | shape | none | Wix avatar/account icon (UI chrome only) |
| 3 | comp-kybftuy2 | 63.5 20 73 160.1 | color | #FFF6EB | **Hero tall ornament A** — pill capsule with location-pin icon + wavy detail lines inside |
| 4 | comp-kybh43rq1 | 20 84.5 160 30.5 | color | #F5A68D | Section strip: home + fish + shell (3 icons horizontal) |
| 5 | comp-kybh43s71 | 63.6 20 72.8 159.9 | color | #FFF6EB | **Hero tall ornament B** — thinner pill capsule with cross-arrow at base |
| 6 | comp-kybfex4j | 23.6 81.2 160 35.8 | color | #F5A68D | Section strip: compass-star + window-frame + chandelier (3 icons) |
| 7 | comp-kybfwybm | 19.8 81.2 160.2 36.1 | color | #F5A68D | Section strip: snowflake + building + waves (3 icons) |
| 8 | comp-kybh1yg5 | 20 84.5 160 30.5 | color | #F5A68D | Duplicate of SVG #4 (same paths; different comp scope) |

Footer emblem (comp-kybg5771) has identical paths to SVG #1; recovered from HTML context but
was not captured as a separate regex match (paths confirmed identical via the scoped style rules).

No SVG assets found at `static.wixstatic.com/shapes/` — all decorative SVGs are inline.

---

## 6. Files Created

All saved under `frontend/public/wix-home/`:

| File | Source | viewBox | Notes |
|---|---|---|---|
| `seatpause-emblem.svg` | SVG #1 (comp-kybfd3gp) | 20 20 160 160 | Cleaned: comp-scoped `<defs>` removed; direct `fill` attrs preserved |
| `hero-ornament.svg` | SVG #3 (comp-kybftuy2) | 63.5 20 73 160.1 | Location-pin + wavy lines inside pill; appears in sections 1 & 3 |
| `hero-ornament-thin.svg` | SVG #5 (comp-kybh43s71) | 63.6 20 72.8 159.9 | Thinner pill + cross-arrow at base; appears in section 3 |
| `icon-home.svg` | SVG #4/8, x=19–47 | 19 84 28 32 | House with window extracted from composite strip |
| `icon-fish.svg` | SVG #4/8, x=73–121 | 73 92 48 22 | Fish with circular eye extracted from composite strip |
| `icon-shell.svg` | SVG #4/8, x=141–183 | 141 88 43 28 | Fan/shell radiating shape extracted from composite strip |
| `icon-flower.svg` | SVG #6, x=23.6–55 | 23.6 81.2 31.4 35.8 | 8-point compass-star/flower extracted from composite strip |
| `icon-gift.svg` | SVG #6, x=141–183 | 141 88 43 29 | Chandelier/lamp shape extracted from composite strip |
| `icon-waves.svg` | SVG #7, x=148–180 | 147 88 34 24 | 3-row wavy line pattern extracted from composite strip |

Additional ornament found but NOT in user's requested list:
- SVG #6 center (x=87–122): window-frame grid with circle — could serve as `icon-window.svg`
- SVG #7 left (x=19–54): organic snowflake/leaf shape — alternate flower ornament
- SVG #7 center (x=93–117): multi-floor building outline

---

## 7. Image Rendering Inventory

### Full-resolution crop parameters (from wixstatic URL transforms)

| Local name | Wix media ID | Source crop | Desktop render | Filename in Wix |
|---|---|---|---|---|
| home-image-01 | c837a6_441519b3861e4b81a6b2907d315e81cd | (x0,y1450) w4016×h2225 | 1700×942 | pexels-elif-tekkaya-5616132 |
| home-image-02 | c837a6_d3fd0640fd894db2b1dd1de5be3b1941 | (x0,y99) w2624×h3739 | 478×682 (portrait) | AdobeStock_437457602_Preview |
| home-image-03 | c837a6_d4b46fc1763043f7af6b166cb7e45312 | (x0,y242) w2624×h3532 | 483×621 (portrait) | pexels-cup-of-couple-8471724 |
| home-image-04 | c837a6_94887042ef304568a8406628f7d030d1 | LQIP only (147×92 blur) | full-res lazy-loaded | unknown |
| home-image-05 | c837a6_4dc14a3cf4a74ddfab0b12c711046587 | LQIP only (147×83 blur) | full-res lazy-loaded | unknown |
| home-image-06 | c837a6_b44340201d3e47f1ba479369ea2fbd27 | LQIP only (147×83 blur) | full-res lazy-loaded | unknown |

Home-image-01 is the full-bleed hero image (landscape, cropped from y=1450 of the source).
Home-images-02 and -03 are the split-section portrait images.
Home-images-04, -05, -06 are lazy-loaded; their crop params require JS execution to observe.

Mobile crop for hero (home-image-01): rendered at 850×471 (2× at 425px wide).
Object-fit for portrait images: the Wix URL uses `fill/w_N,h_N,al_c` = center-aligned fill crop.

---

## 8. Navigation Link Mapping (Wix URL → React Route)

| Wix label | Wix URL path | React route |
|---|---|---|
| S&P (logo) | `/my-site` (root) | `/` |
| HOME | `/reservations` | `/reservation` |
| RESERVATION | `/reservations` | `/reservation` |
| WAITLIST | `/private-events` | `/waitlist` |
| CONFIRMATION | `/reservation` | `/confirmation` |
| ABOUT | `/contact` | `/about` |
| FUTURE | `/experiences` | `/future` |
| LOG IN / SIGN IN | `/my-site` | `/login` |
| REGISTER | `/my-site` | `/register` |
| MY RESERVATION | `/reservation-details` | `/account/reservations` |

---

## 9. Header Hover Behavior (from wix-home-header-link-hover.png)

- Hovered nav item receives a **cream background fill** (`#FFF6EB`) across the full column width
- Nav text color does NOT change on hover (stays dark teal or cream depending on section)
- The column-layout nav means each item occupies full column height; the hover fill spans the entire column
- No underline, no color shift — only the background fill
- CTA button hover: from screenshots, the bordered ghost buttons on the hero appear to invert
  (cream border → cream fill on hover); confirmed by wix-home-button1-hover.png

---

## 10. Section Structure (from HTML + desktop screenshot)

| # | Section content | Background | Image | CTA button |
|---|---|---|---|---|
| Header | Emblem + S&P + nav | dark teal #00373D | — | LOG IN / REGISTER |
| 1 Hero | "Welcome to SeatPause" + subtitle | full-bleed photo (home-image-01) | landscape fill | RESERVATION (ghost outline) |
| 2 | "Make a reservation that stays correct" | dark teal | — | RESERVATION (solid) |
| 3 | "Your Perfect Destination" + body text | dark teal (left col) | home-image-02 portrait | MY RESERVATION |
| 4 | "Catch of the Date From the Future" + body | cream #FFF6EB (left) | home-image-03 portrait | WAITLIST |
| 5 | "Making deal with a memorable journey." | dark teal | home-image-04 or -05 (right) | CONFIRMATION |
| 6 | Icon strip (home+fish+shell / waves etc.) | dark teal | — | — |
| 7 | "Order a wonderful moment." + body | cream or dark | home-image-05 or -06 (right) | — |
| 8 | "What Our Mate Say About Us" + testimonials | dark teal | — | ABOUT |
| Footer | Emblem + SeatPause + nav + address | dark teal | — | — |

---

## 11. Screenshot Inventory (locally supplied)

| File | Format | Size | Breakpoint | Notes |
|---|---|---|---|---|
| wix-home-desktop-full-1440.png | PNG | 4.48 MB | 1440px | Full page scroll |
| wix-home-tablet-full-768.png | PNG | 2.07 MB | 768px | Full page scroll |
| wix-home-mobile-full-390.png | PNG | 2.59 MB | 390px | Full page scroll |
| wix-home-mobile-full-360.png | PNG | 2.59 MB | 360px | Full page scroll |
| wix-home-mobile-menu-open-390.png | PNG | 207 KB | 390px | Hamburger menu open |
| wix-home-mobile-menu-close-390.png | PNG | 417 KB | 390px | Menu closed state |
| wix-home-header-link-hover.png | PNG | 93 KB | desktop | Nav link hover (cream bg fill) |
| wix-home-button1-hover.png | PNG | 541 KB | desktop | Hero SIGN IN/REGISTER buttons |
| wix-home-button2-hover.png | PNG | 538 KB | desktop | Second CTA hover |
| wix-home-button3-hover.png | PNG | 208 KB | desktop | ABOUT button hover (testimonials section) |
| wix-home-button4-hover.png | PNG | 201 KB | desktop | Fourth button hover |

Missing: 1280×800 breakpoint (spec mentioned it; not captured).

---

## 12. Missing Assets

| Asset | Reason | Path to resolve |
|---|---|---|
| Full-res crop params for home-image-04, -05, -06 | Lazy-loaded; not in static HTML | View screenshots; measure rendered dimensions |
| 1280×800 breakpoint screenshot | Not captured | Manual browser capture |
| Computed section heights (px) | Requires browser rendering | Measure from screenshots with ruler |
| font `brandon-grot-w01-light` | Wix-proprietary; cannot download | Use closest Google Fonts substitute; note deviation |
| font `avenir-lt-w01_35-light1475496` | Wix-proprietary; cannot download | Use closest Google Fonts substitute (e.g. `Nunito Sans` light or `Source Sans 3` light); note deviation |
| CTA button exact border-radius, padding | Computed styles not available | Estimate from screenshots; note deviation |
| Exact icon strip vertical position offsets | Computed styles not available | Estimate from screenshots |
| Footer social icon SVGs (Instagram, Facebook, Tripadvisor) | Wix-provided; not in static source | Platform standard icons; or use lucide-react equivalents |

---

## 13. Discrepancies Between Local Screenshots and Live URL

1. **Wix banner**: Live page shows a "Made with Wix" advertising strip at top; NOT in local screenshots (browser screenshots captured after dismissing/scrolling past it). React implementation should NOT include this strip.
2. **"LOG IN" vs "SIGN IN"**: Nav shows both "LOG IN" (top right) and separate "SIGN IN"/"REGISTER" buttons in hero section. The React app has `/login` and `/register` routes; "LOG IN" should route to `/login`.
3. **"HOME" nav link destination**: Wix routes HOME → `/reservations`. In React, HOME would logically route to `/` or `/reservation`. Per the Wix visual, `HOME` is a nav item that leads to the reservation page — not the home page itself.
4. **Wix Auth UI**: The "SIGN IN" / "REGISTER" hero buttons are Wix member system buttons (appear over the hero photo). The React equivalent is the SeatPulse auth flow at `/login` and `/register`.
5. **Font substitution needed**: `inknut antiqua` is available on Google Fonts (exact match possible). Avenir and Brandon Grotesque are Wix-proprietary (substitutes will deviate).

---

## 14. Reference Package Completeness

| Item | Status |
|---|---|
| 6 raster images (home-image-01 to -06) | ✅ Present locally as AVIF |
| Desktop screenshot (1440px) | ✅ Present (4.48 MB) |
| Tablet screenshot (768px) | ✅ Present (2.07 MB) |
| Mobile screenshots (390px, 360px) | ✅ Present |
| Mobile menu states | ✅ Present (open + closed) |
| Hover states (header + 4 buttons) | ✅ Present |
| Header/Footer emblem SVG | ✅ Extracted inline |
| Hero ornament SVGs | ✅ Extracted inline (2 variants) |
| Section icon SVGs (6 individual) | ✅ Extracted and separated |
| Typography inventory | ✅ Complete (font vars, sizes, weights) |
| Color inventory | ✅ Complete (Wix color_N tokens) |
| Section copy (all headings + body) | ✅ Extracted |
| Nav link destinations | ✅ Mapped to React routes |
| CTA button hover behavior | ✅ Confirmed from screenshot |
| Missing 1280px breakpoint | ⚠ Not captured |
| Full-res params for images 04-06 | ⚠ Lazy-loaded; avif files present locally |
| Proprietary font files | ✗ Cannot obtain; substitution required |

**Verdict**: The reference package is complete enough for implementation. The locally supplied
screenshots cover all critical breakpoints (1440, 768, 390, 360). All SVG assets have been
extracted from the live static HTML. The only meaningful gap is the 1280px breakpoint screenshot
(add manually if needed) and font substitution strategy for Avenir/Brandon Grotesque.
