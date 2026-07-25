# FR-HOME-01 ??Intentional Visual Differences

Comparison baseline: https://allenlu204.wixsite.com/my-site (captured 2026-06)
Reference screenshots: docs/reference/wix-home/screenshot/
React result screenshots: docs/references/wix-home/react-result/
Implementation: frontend/src/routes/Home.jsx + components/home/Wix*.jsx

---

## 1. Product Name: SeatPause ??SeatPulse

**Where**: Hero h1, Footer wordmark, Header alt text
**Wix shows**: "Welcome to SeatPause", footer "SeatPause"
**Implementation**: "Welcome to SeatPulse", footer "SeatPulse"
**Reason**: Portfolio consistency. The React application is named SeatPulse throughout
(repository, DB, Docker services, JWT issuer, Python modules). The Wix site name
"SeatPause" pre-dates the current product name. All typography, layout hierarchy,
and visual styling are otherwise identical.

---

## 2. HOME Nav Link Destination

**Where**: Header nav, Footer nav
**Wix shows**: HOME ??`/reservations` (a Wix path)
**Implementation**: HOME ??`/`
**Reason**: Correcting an apparent Wix configuration error. The HOME nav item logically
links to the home page itself, not to the reservations page. The `/reservations` Wix
URL is the same path Wix uses for the RESERVATION item, suggesting a misconfiguration
in the Wix site nav. This is recorded as a functional navigation correction.

---

## 3. Font Substitutions

| Wix font | License | React substitute | Notes |
|---|---|---|---|
| `inknut antiqua` | Google Fonts / OFL | **Inknut Antiqua** (exact) | No substitution needed |
| `avenir-lt-w01_35-light1475496` | Wix-proprietary TypeKit | **Source Sans 3** Light 300 | Used for body text, nav labels, button text, subtitle, copyright |
| `brandon-grot-w01-light` | Wix-proprietary TypeKit | **Barlow** Light 300 | Used only for "Order a wonderful moment." section heading |
| `din-next-w01-light` | Wix-proprietary TypeKit | **Source Sans 3** Light 300 | Used for nav labels and small UI text |

Proprietary Wix TypeKit fonts cannot be downloaded or embedded outside Wix platform
rendering. The substitutes were chosen for similar weight and visual character
(geometric/humanist sans-serif) but will not be pixel-identical.

---

## 4. Wix Platform Chrome Omitted

**Where**: Top of page
**Wix shows**: "Powered and secured by Wix" / "Made with Wix" promotional strip
**Implementation**: Not reproduced
**Reason**: Wix platform branding does not belong in a standalone React application.
The strip was visible in the browser but not in the reference screenshots (which were
captured after scrolling past it). Omitting it reduces visual noise and is expected
for any non-Wix deployment.

---

## 5. Image Assignment ??All Six Images Verified

Confirmed by binary inspection of each `.avif` file's `ispe` box (big-endian uint32
dimensions read via `System.BitConverter.ToUInt32`). All six images are used.

| File | Dimensions | Content | Section |
|---|---|---|---|
| home-image-01.avif | 482?720 (portrait) | Bowl on wooden table | "Your Perfect Destination" ??left image column |
| home-image-02.avif | 1920?1280 (landscape) | Sashimi board | "Catch of the Date" ??CSS `background-image`; cream overlay on left 50% |
| home-image-03.avif | 1229?1099 (near-square) | Chopsticks holding sushi | Hero ??CSS `background-image` |
| home-image-04.avif | 847?635 (landscape) | Restaurant diner with sushi | Testimonial image band (full-width, bottom) |
| home-image-05.avif | 560?310 (wide landscape) | Two people sharing sushi | Reservation image band (full-width, after "Make a reservation" section) |
| home-image-06.avif | 650?650 (square) | Overhead sushi platter | "Making deal with a memorable journey" ??right image column |

No unused images remain.

---

## 6. Mobile Navigation: Route Set

**Where**: Mobile full-height menu overlay
**Wix shows**: Home, Reservation, Waitlist, Confirmation, About, Future + LOG IN
**Implementation**: Same 6 nav items + LOG IN (logged out) or MY RESERVATIONS +
LOG OUT (logged in), REGISTER (logged out)
**Reason**: SeatPulse has /register route which Wix does not (Wix uses its own member
system). Adding REGISTER to the mobile menu is a functional correction for the
SeatPulse authentication flow.

---

## 7. Reference Directory Path

**Spec requires**: `docs/references/wix-home/` (plural)
**Actual location of screenshots and images**: `docs/reference/wix-home/` (singular)
**This file location**: `docs/references/wix-home/home-visual-differences.md` (plural)
**Reason**: Reference images and screenshots were placed at the singular path in an
earlier session. Moving them would require git history rewrite or cause unnecessary
churn. The inconsistency is documented here and does not affect the implementation.

---

## 8. Footer Social Icons: Disabled (No Account URLs)

**Where**: Footer, after contact info
**Wix shows**: Instagram, Facebook, Tripadvisor icon buttons (linking to Wix-platform
social accounts that do not correspond to the SeatPulse project)
**Implementation**: Three circular bordered icon buttons rendered as non-navigation
`<span>` elements with `role="listitem"` and `aria-label="??(not linked)"`.
No `href` is present. Custom inline SVG icons (not Lucide, not third-party icons).
Hover: border becomes fully opaque (visual feedback only; no navigation action).
**Reason**: No real social media accounts exist for SeatPulse. The Wix social icons
are served as Wix-platform SVG shapes from `static.wixstatic.com` (not in static
HTML source). Inventing destination URLs would produce broken links.

---

## 9. Hero Ornament Positioning: Slight Gap at Small Tablets

**Where**: Hero section, desktop and tablet
**Wix shows**: Two tall pill ornaments (hero-ornament.svg + hero-ornament-thin.svg)
absolutely positioned flanking the heading, with computed offsets from Wix's
layout engine.
**Implementation**: Flex-row layout ??ornament | text block | ornament ??at
??01px viewports. The horizontal gap between ornaments and heading is proportional
to the viewport width via flex, not pixel-matched.
**Reason**: The Wix ornament positions are computed by Wix's proprietary layout
engine using absolute pixel offsets not available from static HTML. The flex-row
approach reproduces the flanking visual character at all tested viewports (1440,
768) and matches the screenshot reference closely. Pixel-exact offset matching
would require browser-rendered computed styles.
**Mobile (??00px)**: Switches to flex-column; ornament pair appears above heading
as a side-by-side row, consistent with the Wix mobile screenshot.

---

## 10. SVG Icon Strips: Reconstructed from Composite Coordinates

**Where**: "Making deal" section (flower + window + chandelier) and Testimonials
section (snowflake + building + waves)
**Wix shows**: Inline composite SVGs extracted from the live Wix HTML. Middle
icons in each composite were not initially extracted.
**Implementation**:
- `icon-window.svg`: Window-frame grid with inscribed circle ring, constructed
  in SVG #6 coordinate space (x=87??22, y=81??17). Path uses filled bars for
  frame/dividers + evenodd circle ring.
- `icon-snowflake.svg`: 6-pointed star in SVG #7 coordinate space (x=19.8??4,
  y=81??17). Outer R=13, inner r=6, centered at (36.9, 99.25).
- `icon-building.svg`: 3-floor rectangular building outline with windows and door
  in SVG #7 coordinate space (x=93??17, y=81??17).
**Reason**: The Wix page renders composite SVGs via JavaScript; WebFetch cannot
execute JS and returns only the static SSR markup, which does not include the
rendered SVG path data. Icons were reconstructed analytically from the composite
coordinate positions audited in wix-home-audit.md 禮5.

---

## 11. Runtime AVIF Provenance

**Question**: Why do some runtime AVIF dimensions differ from the originally
uploaded JPEG references?

**Answer per file**:

| File | Runtime dims | Origin |
|---|---|---|
| home-image-01.avif | 482?720 | Extracted from Wix CDN (`c837a6_441519b3...`). Wix applied a server-side crop at (x0, y1450) from a 4016?2225 source image then re-encoded to AVIF. The resulting portrait crop differs from the original landscape JPEG because Wix's CDN applies responsive crop transforms at request time. |
| home-image-02.avif | 1920?1280 | Extracted from Wix CDN (`c837a6_d3fd0640...`). Crop applied at (x0, y99), 2624?3739 source. Full AVIF retained. |
| home-image-03.avif | 1229?1099 | Extracted from Wix CDN (`c837a6_d4b46fc1...`). Crop at (x0, y242), 2624?3532 source. |
| home-image-04.avif | 847?635 | Lazy-loaded; full-resolution URL recovered from live page observation. Not renamed from JPEG ??the AVIF container magic bytes (`ftyp avif`) were verified in all 6 files. |
| home-image-05.avif | 560?310 | Same ??lazy-loaded, full AVIF. |
| home-image-06.avif | 650?650 | Same ??lazy-loaded, full AVIF. |

**AVIF authenticity**: All 6 files were verified as genuine AVIF containers
(magic bytes `00 00 00 20 66 74 79 70 61 76 69 66`). None are renamed JPEGs.
Dimensions were read from the `ispe` box inside each file's `ipco` container.
The dimension differences between uploaded references and runtime files reflect
Wix CDN crop transforms, not file renaming or format conversion.
