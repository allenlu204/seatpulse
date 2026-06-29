# SeatPulse Frontend Design Specification

SPS-12 — unified frontend design spec for the SeatPulse Demo Console.
Documentation only. Do not modify backend files. Do not implement from this file alone without Prompt 0 safety rules.

---

## 1. Frontend Product Positioning

SeatPulse is a **backend correctness portfolio project**, not a production restaurant application.

The frontend exists for one purpose: to give a recruiter or interviewer a clear, polished way to
understand what the system does without reading curl commands or pytest output.

**What the frontend is:**
- A demo console that visualizes the reservation and waitlist flow.
- A portfolio evidence layer that surfaces the correctness guarantees of the backend.
- A professional showcase that communicates technical depth through UI precision.

**What the frontend is not:**
- A restaurant's booking website.
- A marketplace for finding restaurants.
- A payment or checkout flow.
- An authenticated user product.
- A mobile-first consumer app.

Every design decision must serve the goal: make the backend correctness story legible and credible.
If a UI element cannot be traced back to a backend concept or a correctness demonstration,
it probably does not belong.

---

## 2. Page Map

| Page | Route | Purpose |
|---|---|---|
| Home | `/` | Landing — what SeatPulse is, how it works, demo entry point |
| Reservation | `/reservation` | Slot selection + reservation creation form |
| Waitlist | `/waitlist` | Waitlist status — queue position, FIFO rule, cancel action |
| Reservation Confirmation | `/confirmation` | Booking success — summary card, booking ID, status |
| About SeatPulse | `/about` | Project philosophy, system evidence, architecture overview |
| Future Vision | `/future` | Roadmap — planned directions, explicitly not implemented |

All routes are accessible from the global nav. No auth required. No protected routes.

---

## 3. Unified Visual Art Direction

The product reads as a **polished SaaS demo console with a warm restaurant-facing visual layer**.

| Attribute | Direction |
|---|---|
| Tone | Professional, minimal, warm-neutral — not cold enterprise, not playful consumer |
| Visual language | Premium but restrained — generous white space, editorial spacing, clean typography |
| Imagery | Photoreal miniature architectural models, warm hospitality interiors, bright daylight people scenes |
| Layout | Grid-anchored, no floating modules, no scattered blocks |
| Motion | Subtle only — no parallax, no auto-play, no bounce animations |
| Color | Off-white base, one warm amber accent, one dark neutral, status-specific semantic colors |
| Typography | One display serif for emotional headlines + one clean sans-serif for UI and data |
| Icons | Functional, 16–24px — never oversized as decoration |

### Page-level mood register

Each page has a distinct emotional tone, but all pages share the same nav, type scale, card system,
and spacing rules. The mood shifts through section background and hero imagery — not through new
arbitrary components.

| Page | Emotional register |
|---|---|
| Home | Welcoming, trustworthy, light |
| Reservation | Focused, premium, considered |
| Waitlist | Warm, patient, hopeful |
| Confirmation | Calm, reassuring, resolved |
| Future Vision | Sunny, forward-looking, honest |
| About | Editorial, confident, credible |

---

## 4. Design Tokens

All color, spacing, radius, and shadow values must be expressed as CSS custom properties
(design tokens). No raw hex or pixel values in component styles.

### 4.1 Global Color Tokens

```css
/* Background */
--color-bg:               #FAFAF8;   /* page background */
--color-bg-muted:         #F0EBE3;   /* alternating section, form area bg */
--color-surface:          #FFFFFF;   /* card / panel surface */

/* Text */
--color-text-primary:     #1A1A1A;   /* main body text */
--color-text-secondary:   #6B6B6B;   /* supporting text, labels, captions */
--color-text-inverse:     #FFFFFF;   /* text on dark backgrounds */

/* Border */
--color-border:           #E5E0D8;   /* card, input, divider borders */
--color-border-strong:    #C8C0B4;   /* emphasized dividers */

/* Brand */
--color-primary:          #E07B39;   /* warm amber — primary CTA, accent */
--color-primary-fg:       #FFFFFF;   /* text on primary button */
--color-secondary:        #1E2330;   /* dark blue-gray — dark hero, nav bg */
--color-secondary-fg:     #FFFFFF;   /* text on secondary/dark background */
--color-accent:           #E07B39;   /* alias for primary in decorative contexts */

/* Semantic */
--color-success:          #2E7D52;   /* confirmed state */
--color-success-bg:       #EAF4EF;   /* confirmed badge background */
--color-warning:          #B07D2A;   /* waitlisted state */
--color-warning-bg:       #FBF3E3;   /* waitlisted badge background */
--color-danger:           #C0392B;   /* slot_full, waitlist_full, error */
--color-danger-fg:        #FFFFFF;   /* text on danger button */
--color-danger-bg:        #FDECEA;   /* error badge background */
--color-neutral:          #6B6B6B;   /* cancelled, disabled */
--color-neutral-bg:       #F5F5F5;   /* cancelled badge background */
```

### 4.2 Status Badge Tokens

Each badge variant has three tokens: background, text, and border.

```css
/* Confirmed */
--badge-confirmed-bg:           #EAF4EF;
--badge-confirmed-text:         #2E7D52;
--badge-confirmed-border:       #A8D5B8;

/* Waitlisted */
--badge-waitlisted-bg:          #FBF3E3;
--badge-waitlisted-text:        #B07D2A;
--badge-waitlisted-border:      #E8CFA0;

/* Cancelled */
--badge-cancelled-bg:           #F5F5F5;
--badge-cancelled-text:         #6B6B6B;
--badge-cancelled-border:       #D4D4D4;

/* Slot Full */
--badge-slot-full-bg:           #FDECEA;
--badge-slot-full-text:         #C0392B;
--badge-slot-full-border:       #F0C0BB;

/* Waitlist Full */
--badge-waitlist-full-bg:       #FDECEA;
--badge-waitlist-full-text:     #C0392B;
--badge-waitlist-full-border:   #F0C0BB;
```

### 4.3 Page Theme Token Sets

These override or extend global tokens for specific page sections.

#### Reservation — dark hero theme

```css
--reservation-hero-bg:          #1E2330;
--reservation-hero-text:        #FFFFFF;
--reservation-hero-text-secondary: #A8AEBF;
--reservation-hero-border:      #2E3548;
--reservation-hero-input-bg:    #2A3245;
```

#### Waitlist — warm wood theme

```css
--waitlist-wood-tint:           rgba(196, 149, 106, 0.15);   /* overlay on wood section */
--waitlist-sunlight-gold:       #D4A96A;
--waitlist-terracotta-accent:   #C4714A;   /* small accent strip only */
--waitlist-cream:               #F2ECE0;
```

#### Confirmation — bright ivory theme

```css
--confirmation-bg:              #F5F0E8;
--confirmation-sage:            #8BAF7A;   /* soft green accent in imagery */
--confirmation-sage-tint:       rgba(139, 175, 122, 0.15);
```

#### Future Vision — sunlight theme

```css
--future-section-bg:            #FFF3E8;
--future-sunlight-gold:         #D4A96A;
--future-sky-blue:              #87BFDB;   /* appears in imagery, not UI */
--future-card-border:           #F0C8A0;
```

### 4.4 Spacing Tokens

```css
--space-1:   4px;
--space-2:   8px;
--space-3:   12px;
--space-4:   16px;
--space-5:   20px;
--space-6:   24px;
--space-8:   32px;
--space-10:  40px;
--space-12:  48px;
--space-16:  64px;
--space-24:  96px;
--space-32:  128px;
```

### 4.5 Radius and Shadow Tokens

```css
--radius-sm:    6px;
--radius-md:    8px;
--radius-lg:    12px;
--radius-xl:    16px;
--radius-pill:  9999px;

--shadow-sm:    0 1px 2px rgba(0, 0, 0, 0.06);
--shadow-md:    0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.04);
--shadow-lg:    0 4px 12px rgba(0, 0, 0, 0.08), 0 2px 4px rgba(0, 0, 0, 0.04);
```

---

## 5. Typography System

### 5.1 Typeface Selection

| Role | Recommended font | Fallback stack |
|---|---|---|
| Display (headlines, pull quotes) | Playfair Display | Georgia, serif |
| UI / Body (nav, labels, body, data, code) | Inter | system-ui, -apple-system, sans-serif |

Both are available as free Google Fonts. Load only required weights (see below).
Never use more than two typefaces in the product.

### 5.2 Type Scale

```css
--text-xs:   12px;
--text-sm:   14px;
--text-base: 16px;
--text-lg:   20px;
--text-xl:   24px;
--text-2xl:  32px;
--text-3xl:  48px;
--text-4xl:  64px;
```

Never use arbitrary type sizes. Always use a token from this scale.

### 5.3 Semantic Heading Map

| Element | Size | Font | Weight | Line-height | Usage |
|---|---|---|---|---|---|
| H1 | 48–64px | Playfair Display or Inter | 700–800 | 1.0–1.1 | Page hero headline, one per page |
| H2 | 32px | Inter | 700 | 1.2 | Section title |
| H3 | 24px | Inter | 600 | 1.3 | Card title, subsection title |
| Body | 16px | Inter | 400 | 1.6 | All paragraph text |
| Small | 14px | Inter | 400 | 1.5 | Labels, supporting text, form help |
| Caption | 12px | Inter | 400 | 1.5 | Timestamps, metadata, monospace IDs |

### 5.4 Font Weight Rules

| Weight | Usage |
|---|---|
| 400 | Body, paragraph, input value, badge text |
| 500 | Medium emphasis — nav links, subheadings |
| 600 | Semi-bold — card titles, button labels, H3 |
| 700 | Bold — section headings (H2), primary labels |
| 800 | Extra-bold — hero headlines (H1) in Inter |

Playfair Display uses 400 and 700 only. Do not bold Playfair beyond 700.

### 5.5 Monospace

```css
--font-mono: 'JetBrains Mono', 'Fira Code', 'Courier New', monospace;
```

Used for: Booking IDs, Customer IDs, Idempotency Keys, terminal output in evidence cards.

---

## 6. Layout System

### 6.1 Container and Grid

```css
--max-width:        1280px;
--grid-columns:     12;
--grid-gutter:      24px;   /* gap between columns */
--page-padding-sm:  24px;   /* < 640px */
--page-padding-md:  48px;   /* 640–1024px */
--page-padding-lg:  80px;   /* > 1024px */
```

All content lives inside a max-width container centered on the page.
No full-bleed content except hero images and full-width section backgrounds.

### 6.2 Section Spacing

```css
--section-gap-sm:   64px;   /* mobile sections */
--section-gap-md:   96px;   /* tablet sections */
--section-gap-lg:   128px;  /* desktop sections */
```

All sections use the same spacing token for their top/bottom padding.
Never mix arbitrary pixel values section by section.

### 6.3 Component Dimensions

```css
--navbar-height:    64px;
--card-padding:     24px;
--card-radius:      12px;    /* matches --radius-lg */
--form-max-width:   640px;   /* centered form areas */
--input-height:     44px;
--button-height:    44px;
```

### 6.4 Hero Heights

| Page | Hero height |
|---|---|
| Home | `min-height: 540px` — split layout |
| Reservation | `min-height: 480px` — dark hero section with model images |
| Waitlist | `min-height: 320px` — warm wood image band |
| Confirmation | `min-height: 240px` — narrow still-life strip |
| Future Vision | `min-height: 560px` — full-bleed daytime people image |
| About | `min-height: 400px` — lead editorial image in model grid |

### 6.5 Responsive Breakpoints

```css
/* sm */  @media (min-width: 640px)  { ... }
/* md */  @media (min-width: 768px)  { ... }
/* lg */  @media (min-width: 1024px) { ... }
/* xl */  @media (min-width: 1280px) { ... }
```

Mobile-first. All components and layouts are defined for mobile first, then overridden upward.

### 6.6 Form Layout

Forms are centered, max-width `--form-max-width` (640px), within the standard container.
Fields are stacked vertically with `--space-4` (16px) between them.
Submit button is full-width on mobile, auto-width on desktop.

---

## 7. Component Rules

### 7.1 Button

Three variants: `primary`, `ghost`, `danger`. No other variants.

| Property | Primary | Ghost | Danger |
|---|---|---|---|
| Background | `--color-primary` | transparent | `--color-danger` |
| Text | `--color-primary-fg` | `--color-text-primary` | `--color-danger-fg` |
| Border | none | 1.5px `--color-border` | none |
| Height | `--button-height` (44px) | `--button-height` | `--button-height` |
| Padding | 12px 24px | 12px 24px | 12px 24px |
| Radius | `--radius-md` (8px) | `--radius-md` | `--radius-md` |
| Font | 16px / weight 600 | 16px / weight 600 | 16px / weight 600 |
| Hover | 10% darker background | bg `--color-bg-muted` | 10% darker |
| Disabled | opacity 0.5, cursor not-allowed | opacity 0.5 | opacity 0.5 |

**Rule:** One `primary` button maximum per page. All secondary actions use `ghost` or `danger`.

### 7.2 Input

```
Height:           --input-height (44px)
Border:           1.5px solid --color-border
Border-radius:    --radius-md (8px)
Padding:          0 16px
Font:             16px / weight 400 / Inter
Color:            --color-text-primary
Placeholder:      --color-text-secondary
Focus border:     --color-primary
Focus ring:       0 0 0 3px rgba(224, 123, 57, 0.2)
```

**Dark variant** (used inside the Reservation dark hero section):

```
Background:   --reservation-hero-input-bg (#2A3245)
Border:       1.5px solid --reservation-hero-border
Text:         --color-text-inverse (#FFFFFF)
Placeholder:  --reservation-hero-text-secondary (#A8AEBF)
```

### 7.3 Card

Base card used on all pages. Specialized cards extend this base.

```
Background:   --color-surface (#FFFFFF)
Border:       1px solid --color-border
Border-radius: --card-radius (12px)
Padding:      --card-padding (24px)
Shadow:       --shadow-md
```

Cards must always snap to a grid column span. Never position a card with arbitrary offsets.
Never use `position: absolute` to place a card outside the layout flow.

### 7.4 StatusBadge

Five variants corresponding to backend states. Use badge token pairs — never raw hex.

| Variant | Background token | Text token | Border token | Label |
|---|---|---|---|---|
| `confirmed` | `--badge-confirmed-bg` | `--badge-confirmed-text` | `--badge-confirmed-border` | "Confirmed" |
| `waitlisted` | `--badge-waitlisted-bg` | `--badge-waitlisted-text` | `--badge-waitlisted-border` | "Waitlisted" |
| `cancelled` | `--badge-cancelled-bg` | `--badge-cancelled-text` | `--badge-cancelled-border` | "Cancelled" |
| `slot_full` | `--badge-slot-full-bg` | `--badge-slot-full-text` | `--badge-slot-full-border` | "Slot Full" |
| `waitlist_full` | `--badge-waitlist-full-bg` | `--badge-waitlist-full-text` | `--badge-waitlist-full-border` | "Waitlist Full" |

```
Height:         24px
Padding:        4px 10px
Border-radius:  --radius-pill
Border:         1px solid (variant border token)
Font:           12px / weight 600 / Inter
Display:        inline-flex align-items center
```

`slot_full` and `waitlist_full` share the same badge token values but display different labels.

### 7.5 RestaurantCard

Used in SlotSelector and Home demo strip.

```
Structure:
  [Image area: 200px height, object-cover, radius top-left/top-right --radius-lg]
  [Body: --card-padding]
    [Restaurant name: H3 weight, --text-xl]
    [Slot time range: small, --color-text-secondary]
    [StatusBadge: current slot status]
    [CapacityMeter below slot info]
```

Card width: spans 4 columns on desktop (3-column layout), 6 columns on tablet, 12 on mobile.

### 7.6 SlotSelector

A grid of RestaurantCards displaying available slots.

```
Grid:           repeat(3, 1fr) on desktop, repeat(2, 1fr) on tablet, 1fr on mobile
Gap:            --space-6 (24px)
Selected card:  border 2px solid --color-primary, shadow --shadow-lg
Disabled card:  opacity 0.6, cursor not-allowed, pointer-events none
```

#### Slot display states

Each slot card renders in one of four states derived from backend data:

| State | Condition | Card behavior |
|---|---|---|
| `available` | `confirmed_count < capacity` | Selectable; creates a confirmed reservation |
| `full_waitlist_available` | `confirmed_count >= capacity` AND `allow_waitlist=true` AND `waitlisted_count < 20` | Selectable for waitlist only; CTA changes to "Join Waitlist"; badge shows `slot_full` |
| `full_no_waitlist` | `confirmed_count >= capacity` AND `allow_waitlist=false` | Disabled; badge shows `slot_full` |
| `waitlist_full` | `confirmed_count >= capacity` AND `waitlisted_count >= 20` | Disabled; badge shows `waitlist_full` |

**Rules:**
- `full_waitlist_available` remains **selectable** — the user can still click it to join the waitlist. It is not disabled. The primary CTA in the form changes from "Reserve Now" to "Join Waitlist" when this slot is selected.
- `full_no_waitlist` and `waitlist_full` are **disabled** — `opacity 0.6`, `cursor not-allowed`, `pointer-events none`.
- Waitlisted reservations **never count toward the CapacityMeter fill**. The meter reflects confirmed count only. A slot with 1 confirmed + 5 waitlisted against capacity=1 shows the meter at 100% (full), not 600%.

### 7.7 CapacityMeter

A horizontal progress bar showing confirmed reservations vs. slot capacity.

```
Container:  width 100%, margin-top --space-3
Track:      height 8px, radius --radius-pill, bg --color-border
Fill:       border-radius --radius-pill, transition width 0.3s ease
Fill color rules:
  < 80% full:   --color-success (#2E7D52)
  80–99% full:  --color-warning (#B07D2A)
  100% full:    --color-danger (#C0392B)
Label above:  "X confirmed / Y capacity" — --text-sm / --color-text-secondary
```

CapacityMeter counts **confirmed** reservations only. Waitlisted reservations do not count.
This is a direct UI expression of the backend invariant: `confirmed_count ≤ capacity`.

### 7.8 WaitlistQueue

Displays the user's queue position after a waitlisted reservation is created.

```
Layout: single-column, centered

  [Position number: H1 size (48–64px), Playfair Display, --color-text-primary]
    Example: "#3"
  [Queue context: H3 weight, --text-xl]
    Example: "of 7 on the waitlist"
  [Slot name: --text-base, --color-text-secondary]
  [FIFO rule callout: Card component, --text-sm]
    Text: "Earliest request is promoted first when a confirmed reservation is cancelled."
  [Cancel button: ghost variant, "Leave Waitlist"]
```

### 7.9 ReservationSummary

Used on the Confirmation page. Extends the base Card component.

```
Rows (label: value format):
  Booking ID:      monospace, --font-mono, 14px
  Slot:            restaurant name + date/time
  Date / Time:     formatted human-readable
  Customer ID:     monospace, --font-mono, 14px
  Status:          StatusBadge component (confirmed or waitlisted)
  Request ID:      monospace, --font-mono, 12px, label "Request ID" (idempotency key)
```

Do not include: price, payment method, order total, card number, or any checkout field.
This is a reservation confirmation, not a payment receipt.

### 7.10 RoadmapCard

Used exclusively on the Future Vision page.

```
Structure (extends base Card):
  [Title: H3 weight, --text-xl]
  [Description: body, --text-base, --color-text-secondary]
  [Status tag: always present]

Status tag variants:
  "Planned"      — bg --color-bg-muted, text --color-text-secondary
  "Proposed"     — bg --color-bg-muted, text --color-text-secondary
  "Not Started"  — bg --color-bg-muted, text --color-text-secondary
```

**Rule:** Status tag must always be present. Never use "Completed", "Implemented", or "Done"
on a RoadmapCard. The Future Vision page describes directions, not finished features.

### 7.11 ImageFeatureGrid

Used on the About SeatPulse page for the architectural model editorial section.

```
Layout: CSS Grid with mixed card sizes
  Row 1: one full-width lead image card (12 columns)
  Row 2+: two-column sub-grid (6 columns each) alternating with full-width cards

Each cell:
  [Image area: object-cover, varying heights per grid position]
  [Title: H3 weight, margin-top --space-4]
  [Description: --text-sm, --color-text-secondary, margin-top --space-2]
  ["View →" link: --text-sm, weight 600, --color-primary, no underline by default]

Image area aspect ratios:
  Full-width lead: 16:5 (wide editorial band)
  Half-width cells: 4:3
```

On the About page, image areas show: architectural scale model photographs (or placeholders).
Below the ImageFeatureGrid: the technical evidence zone begins (evidence cards, stats strip, code blocks).

---

## 8. Page-Specific Visual Strategy

### 8.1 Home Page (`/`)

**Visual direction:** Bright welcoming architecture/hospitality imagery. Pale ivory and soft sage.
Strong daylight and light-shadow play. Trust, warmth, welcome.

**Layout:**
```
[Navbar — 64px]
[Hero section — min-height 540px]
  Split layout:
    Left (55%): headline + subheadline + primary CTA ("Try the Demo")
    Right (45%): hero image (bright hospitality exterior or interior, daylight + light-shadow)
[How It Works strip — 3 columns]
  Step 1: "Choose a Slot" + icon
  Step 2: "Reserve or Join Waitlist" + icon
  Step 3: "Get Promoted Automatically" + icon
[Demo Slot card — centered, max-width 480px]
  Shows a demo slot with CapacityMeter and "Try It" CTA
[Footer — GitHub link, demo script link, test evidence link]
```

**Background:** `--color-bg` (#FAFAF8). How It Works strip: `--color-bg-muted`.
**No:** church symbols, religious copy, login/auth links, food menus, restaurant marketing copy.
SeatPulse is a backend correctness demo console on this page — not a restaurant's homepage.

---

### 8.2 Reservation Page (`/reservation`)

**Visual direction:** Dark premium UI shell. Three distinct photoreal miniature restaurant
scale models as visual anchors. The buildings are bright and airy; the UI chrome is dark.

**Layout:**
```
[Navbar — dark variant, white text on --color-secondary]
[Dark hero section — min-height 480px, bg --reservation-hero-bg]
  [Three model images: horizontal trio or featured + flanking arrangement]
  [Page headline: "Reserve a Slot" — H1, white]
  [Subheadline: capacity and slot context — small, --reservation-hero-text-secondary]
[Slot selector section — cream bg]
  [SlotSelector component]
[Reservation form section — cream bg]
  [Customer ID input — standard variant]
  [Idempotency Key input — optional, labeled "Request ID (optional)"]
  [allow_waitlist checkbox]
  [CapacityMeter — updates based on selected slot]
  ["Reserve Now" primary button]
[Response display — shows API result inline]
```

**Dark nav override:** `background: --reservation-hero-bg`, nav links in `--color-text-inverse`.
**No:** Chinese palace/temple model imagery, dining table close-ups, laptops, UI mockups in images.

---

### 8.3 Waitlist Page (`/waitlist`)

**Visual direction:** Warm wood tabletop, bright sunlight, small food detail as supporting context.
Cream/off-white base. Terracotta only as a narrow accent strip.

**Layout:**
```
[Navbar — standard light variant]
[Wood texture hero band — min-height 320px]
  [Warm wood tabletop image with sunlight — object-cover]
  [Overlaid card: WaitlistQueue component]
[Waitlist detail section — cream bg]
  [Slot name + date]
  [FIFO rule explanation card]
  [Cancel Waitlist ghost button]
[Status explanation section — --color-bg-muted]
  [StatusBadge "Waitlisted" with explanation text]
  [Note: "You will be promoted automatically when a confirmed reservation is cancelled."]
```

**No:** dark food photography, multiple dishes, restaurant advertising tone, heavy brown darkness.
**Waitlisted status does not count toward slot capacity** — this must be communicated in the FIFO explanation text.

---

### 8.4 Reservation Confirmation Page (`/confirmation`)

**Visual direction:** Bright ivory / cream. Minimal object still-life imagery.
One or two simple objects. Calm premium feeling. This is NOT a payment page.

**Layout:**
```
[Navbar — standard light variant]
[Confirmation status strip — full-width, bg --color-success-bg]
  [Check icon (20px) + "Reservation Confirmed" or "Added to Waitlist"]
[Still-life image band — min-height 240px]
  [Bright ivory still-life: ceramic plate OR folded linen OR reservation card + green accent]
  [One or two objects maximum. Airy negative space. Clean daylight.]
[ReservationSummary card — centered, max-width 560px]
[Action row]
  ["Back to Home" — primary button]
  ["Cancel Reservation" — ghost button (danger styling)]
```

**Explicit rule:** ReservationSummary must not contain: price, order total, payment method,
credit card field, coupon code, cart items, or any checkout UI element.
This is a confirmation page. It confirms a reservation. It is not a payment receipt.

**If status is `waitlisted`:**
- Status strip shows "Added to Waitlist" in amber (`--color-warning-bg`)
- Show WaitlistQueue position below the summary card
- Primary CTA becomes "View Waitlist Status" (links to `/waitlist`)

---

### 8.5 About SeatPulse Page (`/about`)

**Visual direction:** Realistic miniature architecture editorial grid.
Photorealistic scale models in a cream/ivory editorial layout.
Product philosophy text between model images. Technical evidence zone below.

**Layout:**
```
[Navbar — standard light variant]
[Page title section]
  [H1: "About SeatPulse"]
  [Subheadline: what the project is and why it exists]
[ImageFeatureGrid — architectural model editorial zone]
  [Full-width lead image: one featured scale model]
  [Below: 2-column sub-grid of 4 additional models]
  [Each card: model image + title ("Anti-Oversell Lock", "Waitlist FIFO", etc.) + "View →"]
[Product philosophy text — 2-column at desktop]
  [Left: what problem SeatPulse solves]
  [Right: how it solves it (SELECT ... FOR UPDATE, DB invariant, pytest)]
[Stats strip — centered]
  [Latest pytest passed count | warnings if any | DB invariant: (0 rows)]
  [Large typographic numbers, --text-3xl, --color-text-primary]
  [Note: as of last evidence run: 19 passed | 1 warning | (0 rows) — update when pytest output changes]
[Evidence cards zone]
  [One card per test category: Concurrency, Cancellation, Idempotency, Waitlist, JMeter]
  [Each card: title, description, "View Test File →" link]
[Architecture diagram]
  [Client → FastAPI → PostgreSQL with SELECT ... FOR UPDATE annotation]
  [Simple SVG, not decorative photography]
[Footer]
```

**No:** stationery, pens, notebooks, toy blocks, cartoon models, unrelated product photography.
Model images in the ImageFeatureGrid stand in for evidence categories — they are conceptual, not literal.

---

### 8.6 Future Vision Page (`/future`)

**Visual direction:** Sunny summer daytime people scenes. Outdoor terrace, rooftop gathering,
community celebration. Blue sky, golden sunlight. Orange only as natural sunlight accent.
Every roadmap item explicitly labeled "Planned", "Proposed", or "Not Started".

**Layout:**
```
[Navbar — standard light variant]
[Full-bleed hero — min-height 560px]
  [Bright summer daytime image: outdoor terrace / rooftop social / community gathering]
  [Overlaid headline: "What comes next." — H1, white or dark depending on image exposure]
[Disclaimer banner — full-width, bg --future-section-bg, prominent]
  ["These are future directions, not completed features."]
[Roadmap cards grid — 2–3 column on desktop, 1 column on mobile]
  [3–5 RoadmapCard components, each with explicit status tag]
  [Example cards:
    "Email Notification Worker" — Planned
    "Admin Insight Panel" — Proposed, concept only
    "Multi-Restaurant Demo Mode" — Proposed
    "Real-Time Waitlist Events" — Proposed
    "AI Workflow Assistant" — Not Started]
[Section footer text — centered]
  ["The core correctness guarantees are complete. See About SeatPulse for evidence."]
  [Link to /about]
```

**Every RoadmapCard must have a visible status tag**: "Planned", "Proposed", or "Not Started".
**No:** completed/implemented/done labels on any roadmap item.
**No:** night concerts, dark festivals, nightclub imagery, muddy orange overlays.

**Future Vision scope rule:** The Future Vision page may mention planned or proposed concepts by name,
but must never render functional UI for those concepts. Specifically, the Future Vision page must not contain:
- Payment UI (Stripe form, card input, price display)
- Admin UI (management tables, CRUD forms, permission settings)
- Notification UI (email templates, push notification previews, webhook config)
- Auth UI (login form, session management, role selector)
- Maps (location picker, restaurant search by area)
- Reviews (star ratings, user feedback forms)
- Real restaurant search (browse by cuisine, filter by location)

Describing a concept in a RoadmapCard is permitted. Building any part of the concept's UI is not.

---

## 9. Backend Semantic Mapping

This table maps UI states to their backend meaning. The frontend must never misrepresent these concepts.

| UI state / component | Backend concept | Source |
|---|---|---|
| StatusBadge `confirmed` | `reservation.status == 'confirmed'` | `reservations.status` column |
| StatusBadge `waitlisted` | `reservation.status == 'waitlisted'` | `reservations.status` column |
| StatusBadge `cancelled` | `reservation.status == 'cancelled'` | `reservations.status` column |
| StatusBadge `slot_full` | API returned HTTP 409, `detail == 'slot_full'` | API error response |
| StatusBadge `waitlist_full` | API returned HTTP 409, `detail == 'waitlist_full'` | API error response |
| CapacityMeter fill | `COUNT(status='confirmed') / slot.capacity` | `restaurant_slots.capacity` |
| WaitlistQueue position | Queue rank in `ORDER BY created_at ASC, id ASC` among `status='waitlisted'` for slot | `reservations` table |
| Confirmation page HTTP 201 | New reservation created | API response |
| Confirmation page HTTP 200 | Idempotency replay — existing reservation returned unchanged | API response + `idempotency_key` match |
| Idempotency Key field | `reservation.idempotency_key` — safe retry identifier | Request field + DB column |
| Waitlisted does NOT fill CapacityMeter | Waitlisted reservations are excluded from confirmed capacity count | `confirmed_count ≤ capacity` invariant |
| FIFO rule callout | `ORDER BY created_at ASC, id ASC` determines promotion order | `cancel_reservation()` service logic |
| DB invariant note (About/Evidence) | `SELECT ... HAVING COUNT(r.id) > rs.capacity` returns 0 rows | DB invariant query |

### API mismatch rule

If frontend development reveals a mismatch between the frontend's expected API shape and the
actual backend response, **report the mismatch in a comment or doc update**.
Do not change `app/services/reservation.py`, `app/schemas/reservation.py`, or any backend file.

---

## 10. Out of Scope

The following must never be added to the SeatPulse frontend:

| Feature | Reason |
|---|---|
| Authentication (login, signup, session) | SeatPulse has no user accounts; customer is identified by UUID |
| Payment (Stripe, card input, prices, receipts) | SeatPulse has no payment flow; confirmation is not checkout |
| Maps (Google Maps, Mapbox, location pins) | SeatPulse demo restaurants are fictional; no real addresses |
| Reviews (star ratings, text reviews, Yelp) | Out of scope for backend correctness demo |
| Real restaurant search | SeatPulse restaurants are demo/mock data only |
| Recommendation engine | No ML, no ranking, no "you might also like" |
| Admin dashboard | Not part of SeatPulse MVP or portfolio scope |
| Notification worker UI | Planned, not implemented — appears on Future Vision only |
| Backend API changes | The frontend must adapt to the API; the API must not be changed for the frontend |

---

## 11. Image Asset Strategy

### Phase 1 — Placeholder images (implement first)

All image slots should initially use color-block placeholders with correct aspect ratios.
Placeholder color scheme per page:

| Page | Placeholder background | Label text |
|---|---|---|
| Reservation hero (3 models) | `#C8D0DC` (cool gray) | "Restaurant Model 1 / 2 / 3" |
| Waitlist wood hero | `#C4956A` (warm wood) | "Wood Texture — Sunlit" |
| Confirmation still-life | `#F5F0E8` (ivory) | "Still Life — 1 Object" |
| Home hero architecture | `#D4DDD4` (pale sage-gray) | "Architecture — Daylight" |
| Future Vision hero | `#87BFDB` (sky blue-warm) | "Outdoor Gathering — Daytime" |
| About model grid (6 cells) | `#E8E0D8` (warm gray) | "Scale Model 1–6" |

### Phase 2 — Final images (later, separate task)

Images may be replaced in a future task with:
- AI-generated images matching the exact visual direction in `docs/frontend-visual-reference.md`.
- Licensed royalty-free photography matching the approved Canva pass directions.

**Rules for final images:**
- No copyrighted Wix template images.
- No copyrighted Canva template images (Canva-generated images from paid subscription may be used if license permits).
- No images committed to the public repo without clear licensing.
- If uncertain, use the placeholder and document which image is needed.

### Phase 3 — Reference images (never committed)

The reference screenshots from the visual analysis process (Wix templates, Canva rounds) must
never be committed to the public repository. If local reference images exist, place them in
`reference-images/` and add that path to `.gitignore`.
