# SeatPulse Frontend Visual Reference Analysis

This document is for internal design reference only. It analyzes provided screenshots for
layout, mood, and component patterns that can be translated into original SeatPulse UI work.

---

## 1. Purpose of This Document

This document captures visual direction for the SeatPulse demo console frontend.
SeatPulse is a **backend correctness portfolio project**. The frontend exists solely to:

- Present the reservation, waitlist, confirmation, and evidence flows in a polished way.
- Help a recruiter or interviewer understand what the system does without reading curl commands.
- Reinforce — not replace — the test evidence and DB invariant proof.

The frontend must never drift into a generic "restaurant booking app" product.
It is a **demo console for a backend correctness demo**, styled as a professional portfolio piece.

---

## 2. Copyright-Safe Usage Rule

**Screenshots are used as visual mood and composition references only.**

Do not copy:
- Wix template layouts, exact grid proportions, or navigation chrome.
- Any specific imagery, icons, logos, brand copy, or color palettes owned by the referenced sites.
- Text content (slogans, event names, product names).
- Exact component structures that would constitute a derivative work.

Do borrow:
- General mood (warm, dark, bright, editorial).
- Layout principles (split-screen, full-bleed, card grid, stacked sections).
- Typography hierarchy patterns (large display / small label / body / caption).
- Spacing rhythm and whitespace philosophy.
- Image composition style (not actual images).

All SeatPulse UI must be original implementations using design tokens, not copied markup.

---

## 3. Overall Art Direction

SeatPulse's demo console spans six pages, each with a distinct mood, but they must
read as one product. The unifying principle is: **calm confidence**.

| Attribute | Value |
|---|---|
| Tone | Professional, minimal, warm-neutral — not cold/corporate, not playful/consumer |
| Surface palette | Off-white base, one warm accent, one dark neutral |
| Typography | One display serif (headlines) + one clean sans-serif (UI, labels, data) |
| Spacing | Generous — wide margins, breathing room between sections |
| Grid | 12-column max-width container, consistent column gutters |
| Motion | Subtle only — no bouncing, no parallax, no attention-seeking transitions |
| Imagery | Conceptual / abstract — suggest hospitality without literal restaurant stock photos |

Each page mood is described in Section 4. The product identity does not change between pages;
only the emotional register shifts.

---

## 4. Per-Reference Analysis

---

### Reference 1 — Reservation Page
**Source:** Approved Canva images — photoreal miniature restaurant architectural scale models (final direction: PASS after third-round correction)

**Intended SeatPulse page:** Reservation Create / Slot Selection

**Mood:** Premium, focused, bright. The page anchors on three distinct scale-model restaurant concepts; the user is about to make a decision that matters. The UI shell may use a dark frame, but the hero imagery itself must be bright and airy — not gloomy.

#### Primary image direction

Use **three distinct photoreal miniature restaurant architectural scale models**, one per concept:

| Concept | Description |
|---|---|
| Modern glass-and-wood fine dining | Clean lines, floor-to-ceiling glass panels, warm interior wood glow visible through windows |
| Warm bistro courtyard restaurant | Terracotta tiles, arched openings, potted plants, soft Mediterranean warmth |
| Rooftop or terrace restaurant | Open-air structure, railing detail, sky suggestion, warm ambient light |

Camera angle: **elevated 3/4 aerial or clean top-down model view.** Bright daylight lighting with
a subtle warm window glow from inside the building. Western / modern / international restaurant
architecture. The models should feel refined and editorial, not toy-like or cartoonish.

#### What to borrow

| Element | Borrow | How to translate |
|---|---|---|
| Bright miniature model photography | Yes — primary reference | Three restaurant model images as visual anchors in the hero or slot-selector section |
| Dark premium UI frame | Partial | Dark header/nav shell (deep blue-gray or near-black) is still valid for the page chrome |
| High-contrast white text on dark | Yes | Slot name, date, capacity indicator in white on dark nav/header |
| Single warm amber CTA button | Yes — adapt | One primary "Reserve" button in the brand warm accent color |
| Scale-model top-down angle | Yes — concept only | The elevated camera angle implies planning and overview, appropriate for a slot-selection page |
| Clear nav link hierarchy | Yes | Home / Reserve / Waitlist / Evidence — consistent across all pages |

#### What not to borrow

- Chinese palace or temple architecture — the models must be western / modern / international restaurant style.
- Dining table close-ups or food on the table — the models are architectural, not food photography.
- Laptops, computer screens, or UI mockup imagery inside the models.
- Dark, underexposed scenes — the models themselves must be in bright daylight.
- Real full-size buildings — use scale models only; they reinforce the "precision and craft" metaphor.

#### Color mood

Dark cool page frame: `#1E2330` or `#252B3B`. Accent orange: `#E07B39`.
Model image surroundings: cream/white studio background, bright editorial.
White text on dark: `#FFFFFF`. Secondary text: `#A8AEBF`.

#### Layout impression

Dark header/nav shell at top. Below: three model images presented as a horizontal trio or
a single featured model with two smaller flanking images. Reservation form fields below or
beside the imagery, styled for the dark theme. The contrast between bright model imagery and
dark page chrome creates the "premium and focused" tone without making the whole page dark.

#### Typography impression

Large bold sans-serif for the slot name or page title. Medium weight for capacity stats.
Small caps or uppercase label style for metadata (date, time, restaurant name).

#### Image composition

Three miniature architectural restaurant models photographed from an elevated 3/4 or top-down
angle. Bright studio daylight. Subtle warm glow from model windows. Clean cream or white
background behind each model. Macro-photography-level material detail — visible wood grain,
glass reflections, fine structural joints.

#### Component patterns

- Status badge: capacity remaining count, slot status (open / full / waitlisted).
- Form fields: slot selector, customer ID input — minimal, dark-theme styled.
- Primary CTA: full-width or large fixed-bottom button on mobile.
- Three model images: presented as contextual slot-concept visuals, not decorative filler.

#### Risks if copied too literally

If the model images are low-quality or toy-like, the page reads as a children's app.
If the dark shell dominates and the model imagery is too small, it reverts to generic dark-mode corporate.

#### How to translate into SeatPulse

The three model images represent the three restaurant "concepts" a user might be booking at.
Show the slot's capacity as a live data readout (`3 / 10 confirmed`). The models are visual
anchors, not illustration — they signal craft and precision, which aligns with the
anti-oversell correctness theme. The amber CTA "Reserve Now" sits below or beside the imagery.

---

### Reference 2 — Waitlist Page
**Source:** Approved Canva images — warm wood tabletop with bright sunlight (final direction: PASS with correction; brighter, wood-forward, food-minimal)

**Intended SeatPulse page:** Waitlist Join / Waitlist Status

**Mood:** Warm, patient, hopeful — but **bright**, not heavy or dark. Waiting is reframed as anticipation.
The primary visual is **warm wooden tabletop texture under strong natural sunlight**, with a small amount
of food imagery as supporting context. Food must not dominate.

#### Primary image direction

| Element | Direction |
|---|---|
| Primary surface | Warm wooden tabletop — visible wood grain, strong texture, well-lit |
| Lighting | Bright daylight or strong golden sunlight; soft warm shadows cast across the wood |
| Linen / textile | Natural linen napkin or cloth, underlit by sunlight — adds texture contrast |
| Food (supporting only) | One or two simple food items at most — bread, a cup, fruit — suggesting anticipation without advertising |
| Color temperature | Sunlight gold, warm amber, natural wood — never cold blue tones |

The critical correction from earlier rounds: **the wood texture must be strong and dominant**,
the light must be bright (not moody/dark), and food must be **secondary**, not the hero.

#### What to borrow

| Element | Borrow | How to translate |
|---|---|---|
| Warm wooden tabletop texture | Yes — primary | Use as hero image or section background texture for the waitlist state panel |
| Bright natural sunlight | Yes | Strong directional daylight casting soft warm shadows, not dim or moody |
| Linen / soft textile | Yes | Subtle texture layer behind the waitlist card |
| Sunlight gold color mood | Yes | Apply to badge borders, section accents, warm amber highlights |
| Small food detail as supporting context | Partial | One element at most; communicates anticipation without becoming a food ad |
| Serif display headline | Yes | "You're on the list." in large editorial serif |

#### What not to borrow

- Dark food photography or rich moody close-ups — must be bright and airy.
- Too many dishes, busy plates, or styled food spreads — food must not dominate.
- Heavy brown darkness — the wood must read warm and sunlit, not dim.
- Restaurant advertising feeling — this page is about queue status, not food promotion.
- The original Marieke Bellwood portfolio layout, name treatments, or editorial structure.

#### Color mood

Natural wood base: `#C4956A` to `#8B5E3C` range (as texture, not flat color).
Cream surface: `#F2ECE0`. Sunlight gold accent: `#D4A96A`.
Terracotta section band: `#C4714A` (use sparingly — as a small accent strip, not full background).
Dark text: `#2A1F14`.

#### Layout impression

Single-column warm focus. Wood texture image in the upper hero area, cream card overlaid.
The waitlist position number ("#3 in queue") as a large typographic element is still the
primary data readout. The image creates warmth; the data creates clarity.
Keep 70% of the page in neutral cream/off-white; the wood and gold are accents.

#### Typography impression

Large display serif for the emotional headline ("You're on the list."). Clean sans-serif for
queue data ("Position #3 of 7 waitlisted"). Italic serif for the secondary message
("You'll be notified when a seat becomes available.").

#### Image composition

A single wide-crop photograph of a warm wooden tabletop shot from slightly above.
Strong directional sunlight from one side, creating soft warm shadow play.
A linen napkin at the edge. Optional: one bread roll or ceramic cup to imply anticipation.
No stacked plates, no multiple dishes, no food arrangement compositions.

#### Component patterns

- Waitlist position badge: large number, centered, with queue context.
- FIFO rule callout: small box explaining ordering ("earliest request is promoted first").
- Cancel waitlist button: ghost/outline style, less prominent than the confirmation page's CTA.

#### Risks if copied too literally

If food is too prominent, the page reads as a restaurant marketing page, not a demo console.
If the wood is dark/underexposed, the mood becomes heavy instead of patient and hopeful.
The warm palette must stay bright — sunlit wood, not a dim interior.

#### How to translate into SeatPulse

The wood and light carry the emotional message: warmth, patience, anticipation.
Ground it in data: "Position #3 of 7 waitlisted" is the headline.
Below it: the FIFO rule, the slot name, and a ghost-button to cancel.
Use the wood image as a section header, not a full-page background.

---

### Reference 3 — Reservation Confirmation Page
**Source:** Approved Canva images — bright ivory still-life compositions with minimal objects (final direction: PASS; brighter lighting, fewer objects)

**Intended SeatPulse page:** Reservation Confirmed / Booking Success

**Mood:** Bright, clean, calm, reassuring. The user succeeded. The page exhales.
This is a **confirmation page, not a payment page.** No purchasing, pricing, or checkout patterns.

#### Primary image direction

Use **bright ivory / cream still-life compositions with one or two simple objects only:**

| Acceptable objects | Why |
|---|---|
| Reservation card or folded paper card | Directly references the booking confirmation |
| Ceramic plate (empty, clean) | Signals hospitality and the table that is now reserved |
| Folded linen napkin | Calm premium hospitality texture |
| Small soft-green accent element | Color accent — a sprig, a small plant, or a leaf |
| Tiny potted plant or succulent | Freshness, calm, life |

**Critical rule:** only one or two of the above per composition. Clean daylight.
Soft shadows. Airy negative space. Not a styled product shoot with many props.

#### What to borrow

| Element | Borrow | How to translate |
|---|---|---|
| Bright ivory / cream background | Yes | Warm, light page background — not harsh white, not dark |
| Minimal object still-life composition | Yes — primary | A single clean still-life image anchors the confirmation hero |
| Clean daylight, soft shadow | Yes | No dramatic lighting; the tone is calm and resolved |
| Rounded-corner summary card | Yes | Reservation summary card with rounded corners and soft shadow |
| Small status badge (green "Confirmed" pill) | Yes | Status pill from the existing color token system |
| Announcement bar / top status strip | Yes | "Reservation confirmed" bar at the top with a small check icon |

#### What not to borrow

- **Payment UI of any kind** — no credit card icons, no invoice line items, no "Order Total", no pricing.
- **E-commerce checkout patterns** — no carts, no "Place Order", no coupon fields, no receipts.
- Baby/infant product imagery, childcare iconography, or brand elements from infant-product sites.
- Many objects in one frame — one or two objects maximum; the rest is negative space.
- Clutter — cluttered still-life reads as product catalog, not premium confirmation.

#### Color mood

Ivory/cream base: `#F5F0E8`. White card surface: `#FFFFFF`. Confirmed green: `#2E7D52`.
Soft green accent (in imagery): `#8BAF7A`. Text: `#1A1A1A`. Warm border: `#E0D8CC`.

#### Layout impression

Center-aligned success state at top (check icon + headline). Below: the still-life image
as a narrow hero band. Below that: a single summary card with reservation details.
Single primary CTA: "Back to Home." Secondary ghost button: "Cancel Reservation."

#### Typography impression

Medium-weight sans-serif for labels ("Slot Name", "Booking ID"). Regular weight for values.
Small caps or uppercase for section headers ("Your Reservation", "Slot Details").

#### Image composition

One photograph: a bright ivory background with a single ceramic plate or folded reservation
card positioned slightly off-center. One soft-green leaf accent. Daylight from the side.
Long, faint soft shadow. Plenty of empty ivory space around the object.
No food on the plate. No pricing tags. No writing on the card.

#### Component patterns

- Confirmation badge: checkmark icon (16–24px, functional size — not oversized).
- Booking summary card: slot name, date, time, customer ID, status, booking ID.
- Idempotency key display: small monospace text for the key, labeled "Request ID."
- Secondary action: "Cancel Reservation" (ghost button, less prominent than "Back to Home").

#### Risks if copied too literally

If the still-life includes too many objects, it reads as product catalog.
If any pricing, card, or invoice pattern appears, it becomes a payment page.
If the imagery is too "baby product" in color or styling, the professional tone is lost.

#### How to translate into SeatPulse

The still-life image communicates "a table is waiting for you" without showing a table.
The ceramic plate and folded linen are proxies for the hospitality that has been reserved.
Keep it simple: one image, one summary card, one primary CTA. The warmth is in
the calm ivory, the soft green, and the clean typography — not decoration.

---

### Reference 4 — Home Page
**Source:** Approved Canva images — bright welcoming architecture and hospitality interior/exterior (final direction: PASS)

**Intended SeatPulse page:** Home / Landing

**Mood:** Welcoming, trustworthy, warm. Strong daylight and light-shadow play.
Pale ivory and soft sage as the primary color mood. The system is professional and human,
and the frontend must reinforce that without becoming a generic restaurant website.

#### Primary image direction

Use **bright welcoming architecture or restaurant/hospitality exterior/interior photography:**

| Image type | Description |
|---|---|
| Restaurant/hospitality exterior | Inviting façade in bright daylight, light-shadow on walls or pavement |
| Warm interior architecture | Open dining room or courtyard under natural light — airy, not dark |
| Strong light-shadow composition | Daylight casting strong but soft shadows through a window, doorway, or trellis |

Color mood in imagery: pale ivory, soft sage green, warm amber accents from natural sunlight.
The architectural subject communicates: this is a place worth booking, and this system is how you book it.

#### What to borrow

| Element | Borrow | How to translate |
|---|---|---|
| Bright welcoming architecture | Yes — primary | Hero or split-hero image of a hospitality exterior or warm interior |
| Strong daylight and light-shadow | Yes | Directional natural light creating architectural shadow play |
| Pale ivory and sage color mood | Yes | Off-white page base with soft sage green secondary accents in section backgrounds |
| Split hero layout | Yes | Architecture image on one side, value proposition text on the other |
| Large display serif/sans headline | Yes | "Reservations done right." — confident, editorial, large |
| "How it works" secondary section | Yes | 3 steps: Reserve → Wait (if needed) → Get Promoted |
| Simple horizontal navigation | Yes | Home / Reserve / Waitlist / Evidence — no dropdown megamenus |

#### What not to borrow

- Church symbols, religious iconography, or faith-community imagery.
- Religious identity or institutional tone in any copy or visual.
- "Log In" as a primary nav action — SeatPulse has no auth.
- Marketplace clutter — no "Browse Restaurants," no review stars, no location pins.
- The specific yellow-green (`#D4E8A0`) from earlier Oakhaven reference — use soft sage instead.
- Fellowship / community-faith copy patterns.

#### Color mood

Light base: `#FAFAF8` or `#F7F5F0`. Dark text: `#1A1A1A`. Warm amber accent: `#E07B39`.
Soft sage secondary: `#8BA888` or `#A5B89A` (used as accent only, not a large background).
Secondary text: `#6B6B6B`. Card border: `#E5E0D8`.

#### Layout impression

Full-width header section with max-width container. Hero: 55% text left / 45% architecture image right
(or full-bleed hero with overlaid text). Below: 3-column "how it works" strip on pale sage.
Below that: sample slot listing or demo evidence summary. Footer with GitHub link.

#### Typography impression

Large display serif or heavy display sans for the hero headline. Medium sans for subheadline.
Regular sans for body and "how it works" labels. The typographic weight contrast creates hierarchy
without decorative excess.

#### Image composition

A bright architectural photograph: strong natural daylight, light-shadow falling across pale walls
or stone pavement. A hospitality exterior with an inviting entrance, or a warm interior with
open floor-to-ceiling windows. Not a dark moody restaurant. Not a generic stock photo.
The image should feel like somewhere a person would actually want to be.

#### Component patterns

- Hero with dual-column text and architecture image (or full-bleed with text overlay).
- 3-step explainer strip with numbered icons (16–24px, not oversized).
- Sample slot card: "Demo Slot — Capacity 1 — Try It" CTA.
- Footer with link to GitHub, test evidence, and demo script.

#### Risks if copied too literally

If the architectural image is too generic (anonymous café, stock-photo restaurant),
the page reads as a restaurant marketing site. If the sage is overused as a background,
it reads as a wellness or lifestyle brand. If any religious symbol appears, the
page becomes contextually confusing.

#### How to translate into SeatPulse

Use the bright spatial layout and headline confidence. The architecture image communicates
"a real place you can book." The sage and ivory palette keeps the tone calm and professional.
"Try the Demo" is the primary CTA. The 3-step strip grounds the landing page in
the system's actual function, not a product promise.

---

### Reference 5 — Future Vision Page
**Source:** Approved Canva images — sunny summer daytime people scenes, outdoor gatherings (final direction: PASS after third-round correction; night concerts and dark festivals rejected)

**Intended SeatPulse page:** Future Vision / Roadmap

**Mood:** Sunny, forward-looking, warm optimism. The energy is daytime and airy — not dark, not nightclub, not heavy.
Orange appears only as a **natural sunlight accent**, not as a color overlay or brand wash.
Every roadmap item must be explicitly labeled **planned / proposed / not implemented**.

#### Primary image direction

Use **bright summer daytime people scenes in outdoor or social settings:**

| Scene type | Description |
|---|---|
| Outdoor terrace gathering | People at tables, daytime, open sky, relaxed social energy |
| Daytime rooftop social event | Sunny rooftop, blue sky, golden sunlight, light-shadow play |
| Community celebration / daytime party | Open-air gathering, bright daylight, warm ambient energy |
| Garden or courtyard social setting | Natural setting, warm sun, relaxed group interaction |

Lighting: **clear sunlight, blue sky visible, golden sun flare as a natural element**.
Orange is the color of the sun hitting a surface or a person — not a filter applied to the whole image.

#### What to borrow

| Element | Borrow | How to translate |
|---|---|---|
| Bright summer daytime people scenes | Yes — primary | Hero image anchoring the Future Vision section |
| Clear sunlight and blue sky | Yes | Sky and natural sun appear in the images as context, not decoration |
| Golden sun flare (natural, not filter) | Yes | Sunlight hitting glass or a surface — organic energy, not an effect |
| Full-bleed large image as section anchor | Yes | One wide hero image at the section top; page opens with energy |
| Horizontal roadmap card strip | Yes | Roadmap items as a row of cards below the hero (not auto-play carousel) |
| Warm airy optimism | Yes | The page communicates: this system could do more; it's a foundation, not a ceiling |

#### What not to borrow

- Night concerts, dark music festivals, or any nighttime event photography.
- Muddy orange filters or aggressive color overlays that turn scenes dark or heavy.
- Nightclub lighting, stage lights, or dark crowd scenes.
- Crowded chaos — the gathering should feel social and warm, not overwhelming.
- Dark festivals or underexposed scenes — all images must be bright, daytime.
- Concert photography as the source aesthetic — the earlier Karen Verhoeven Visuals direction is superseded.

#### Color mood

This page should feel sunlit and forward-moving.
Sunlight gold: `#D4A96A` to `#E07B39` (as natural accent, not background wash).
Blue sky: `#87BFDB` (appears in imagery, not as UI color).
Page base: bright cream `#FAFAF8` or very light amber `#FFF3E8`.
Roadmap card background: `#FFFFFF` with warm amber border.

#### Layout impression

Full-bleed hero image (sunny daytime people scene) with large display headline overlaid or below.
Below: 3–5 roadmap cards in a horizontal row or a 2-column grid.
Each card: a short title + one-line description + an explicit "planned / not yet implemented" label.
A full-width disclaimer banner at the top of the cards: "These are future directions, not completed features."

#### Typography impression

Bold display for section headline ("What comes next."). Regular sans for roadmap card titles.
Small italic or muted text for the "planned" or "proposed" label on each card — never hidden, always visible.

#### Image composition

A single wide-format photograph: a sunny outdoor gathering or terrace event in daylight.
Blue sky visible. People present but not overcrowded. Natural golden sunlight, no filter.
The composition should feel open and optimistic, not staged. Natural shadow play from sun.

#### Component patterns

- Roadmap card: title, 1-line description, explicit status tag ("planned" / "proposed" / "not started").
- Status disclaimer banner: "These are future directions, not completed features." — placed above the card grid.
- Section divider: a narrow warm amber stripe between the hero and card grid.
- No auto-play carousel — horizontal scroll or static grid only.

#### Risks if copied too literally

If the images are night scenes, the page mood contradicts the intended optimism.
If orange is used as a filter or overlay, it reads as a nightclub event poster.
If roadmap cards lack "planned" labels, recruiters may interpret them as implemented features.

#### How to translate into SeatPulse

The sunny daytime imagery delivers forward energy without the darkness of the earlier concert direction.
The amber is the color of sunlight, not a brand statement. The roadmap cards are honest:
"Notification worker — planned" is better than implying it exists. This page should feel
ambitious and credible, not promotional.

---

### Reference 6 — About SeatPulse Page
**Source:** Approved Canva images — realistic miniature architecture editorial grid (final direction: PASS after third-round correction)

**Intended SeatPulse page:** About SeatPulse / Project Evidence

**Mood:** Editorial, confident, precise. The system is work worth examining.
The visual anchor is a **grid of photorealistic architectural scale models** — varied buildings,
macro photography feeling, cream/ivory background, subtle editorial shadows.
Below the visual editorial section: a technical evidence section with test results and invariant proofs.

#### Primary image direction

Use **photorealistic architectural scale models** with varied building types:

| Model type | Description |
|---|---|
| White cubic model | Clean geometric form, minimal detail, editorial white |
| Glass-block pavilion | Transparent walls, interior structure visible, refined |
| Warm wood-and-stone restaurant-like model | Natural materials, warm tones, hospitality suggestion |
| Bronze or clay vertical model | Tall vertical form, textured surface, warm metallic tone |
| Green eco-building | Living wall or green roof detail, natural-organic material |
| Cool gray-blue serious model | Understated, precise, corporate-serious tone |

Camera style: **macro photography feeling** — close enough to see material texture.
Background: cream or ivory studio surface. Lighting: editorial, soft directional, subtle shadows.
Spacing between models: generous, editorial breathing room. Not a toy table. Not a catalog.

The models serve a metaphor: **each model represents a different dimension of the SeatPulse system
being examined** — just as an architectural scale model is examined before a building is constructed.

#### What to borrow

| Element | Borrow | How to translate |
|---|---|---|
| Varied architectural scale models in editorial grid | Yes — primary | A grid of model images as the hero section of the About page |
| Macro photography feeling with material texture | Yes | Close-enough framing to see wood grain, glass, stone — precision and craft |
| Cream / ivory studio background | Yes | Clean light background behind models, consistent across all model images |
| Subtle soft shadows | Yes | Gentle directional shadows grounding each model — editorial, not dramatic |
| Editorial spacing and grid layout | Yes | Generous white space between models; mixed full-width and half-width card rhythm |
| "View Project →" link style | Yes | "View Evidence →" with arrow, subtle link style for test files |

#### What not to borrow

- Stationery, pens, notebooks, or office supplies — these are unrelated product photography.
- Toy blocks, LEGO, or cartoon-style models — the models must be photorealistic and refined.
- Fake plastic models with obvious seams or toy-like proportions.
- Generic portfolio drift: the architectural grid must contain SeatPulse technical content below the visual section, not a design firm's project list.

#### Color mood

Off-white / cream page background: `#FAFAF8` or `#F5F0E8`. Dark near-black text: `#1A1A1A`.
Thin warm amber separator lines: `#E07B39` at `1–2px` weight.
Model image card borders: `#E0D8CC` (warm, light).
Bronze/clay warm model accent: matches `--color-accent` in spirit.

#### Layout impression

**Two-zone structure:**

1. **Visual editorial zone** (top): A grid of 4–6 model images in varied sizes (full-width lead image + 2-column sub-grid). Product philosophy text in between — what SeatPulse is, why it was built, what correctness means. "View Evidence →" links on each model card.

2. **Technical evidence zone** (below): Evidence cards, stats strip, inline code blocks, and the DB invariant query. This is the substance behind the editorial surface.

The visual zone earns attention; the evidence zone earns credibility.

#### Typography impression

Display weight for section title ("About the Project" or "What This System Proves").
Regular sans-serif for body description. Small caps for card labels ("Test File", "Result", "Command").
Monospace for code blocks and terminal output.

#### Image composition

A set of 4–6 photorealistic architectural scale model images on a cream/ivory studio surface.
Each model photographed in bright, soft directional light. Macro-level material detail: visible
wood grain on the restaurant-like model, glass reflections on the pavilion, textured clay on
the vertical model. Generous white space between models. No other props in frame.

#### Component patterns

- Model image cards: in editorial grid with soft borders and "View →" link text below.
- Evidence card: code block or terminal screenshot, test category title, short description, "View Test File →" link.
- Stats strip: `19 passed`, `1 warning`, `(0 rows)` as large typographic numbers above the evidence cards.
- Architecture diagram: a simple SVG showing Client → FastAPI → PostgreSQL + `SELECT ... FOR UPDATE` annotation.

#### Risks if copied too literally

If the models are low-quality renders or toy-like, the editorial grid loses credibility.
Without the technical evidence zone below, the page looks like a design agency portfolio.
If the model grid contains no link to technical content, recruiters have no path from aesthetics to evidence.

#### How to translate into SeatPulse

Each model represents a dimension of the system: "Anti-Oversell Lock", "Waitlist FIFO", "Idempotency",
"DB Invariant", "JMeter Evidence", "Concurrency Tests". The editorial grid organizes these visually.
Below the models: the actual test results, code links, and invariant proof. The page argument is:
"This system is as precise and considered as a scale model — here's the evidence."

---

## 5. Unified Visual Principles

### 5.1 Layout System

All pages use a 12-column grid with a max-width container (e.g., `1280px`) and consistent
horizontal padding (`24px` on mobile, `48px` on tablet, `80px` on desktop).

Section structure: every section is a full-width band containing a max-width container.
No floating modules outside the grid. No random positioning.

Vertical rhythm: sections use consistent top/bottom padding multiples (e.g., `64px`, `96px`, `128px`).
Never mix arbitrary pixel values section by section.

### 5.2 Typography

Use two typefaces maximum:

| Role | Typeface style | Usage |
|---|---|---|
| Display | Serif or heavy sans | Page headlines, section titles, large numbers |
| UI / Body | Clean sans-serif | Navigation, labels, body text, data values, code |

Type scale: follow a defined scale (e.g., 12 / 14 / 16 / 20 / 24 / 32 / 48 / 64px).
Never use arbitrary type sizes.

### 5.3 Color System

Define tokens, not raw hex values in components:

| Token | Purpose | Example value |
|---|---|---|
| `--color-bg` | Page background | `#FAFAF8` |
| `--color-surface` | Card / panel background | `#FFFFFF` |
| `--color-dark` | Section dark background | `#1E2330` |
| `--color-accent` | Brand warm amber | `#E07B39` |
| `--color-text-primary` | Main text | `#1A1A1A` |
| `--color-text-secondary` | Supporting text | `#6B6B6B` |
| `--color-status-confirmed` | Confirmed reservation | `#2E7D52` |
| `--color-status-waitlisted` | Waitlisted reservation | `#B07D2A` |
| `--color-status-cancelled` | Cancelled reservation | `#6B6B6B` |
| `--color-border` | Card borders | `#E5E0D8` |

### 5.4 Component Rhythm

Every page uses the same base components, configured differently:

| Component | Appears on |
|---|---|
| Page nav | All pages |
| Section hero band | All pages |
| Status badge pill | Reservation, Waitlist, Confirmation |
| Card with border + shadow | Reservation, Confirmation, About |
| CTA button (primary / ghost) | All pages |
| Evidence card | About, Home (summary) |
| Stats strip | Home, About |

Components must be consistent across pages. The Reservation page's card
and the Confirmation page's card use the same base card component.

### 5.5 Page Moods Under One Identity

| Page | Mood | Background | Accent use |
|---|---|---|---|
| Home | Welcoming, light | `--color-bg` (off-white) | One amber CTA |
| Reservation | Premium, focused | `--color-dark` hero + `--color-bg` body | Amber CTA button |
| Waitlist | Warm, patient | `--color-bg` cream/off-white base; warm wood hero or wood-texture section band | Sunlight gold and natural wood; terracotta as small accent strip only |
| Confirmation | Clean, reassuring | `--color-bg` | Green confirmed badge |
| Future Vision | Sunny, forward-looking | Bright summer daylight hero image; ivory/cream content sections below | Sunlight gold / warm amber as natural light accent only — no heavy orange overlay |
| About | Editorial, credible | Cream / ivory editorial grid | Bronze, cool gray-blue, natural green, warm clay (model palette); thin amber line separator |

The product identity is consistent: the same nav, the same type scale, the same card system.
The page mood shifts through background color and section composition, not through random new components.

---

## 6. Anti-Patterns

The following patterns must not appear in SeatPulse frontend:

### Oversized icons

Functional icons (checkmarks, arrows, close buttons, status indicators) must be **16–24px**.
Icons used as decorative section anchors must be explicitly scoped and approved, not a default choice.
A 96px checkmark on the confirmation page is not "celebration design" — it is a visual error.

### Scattered floating modules

Every element belongs to the grid. Do not place elements with arbitrary `position: absolute`
or `top: Xpx` outside the layout flow. If something floats, it floats within a defined container
(e.g., a sticky nav, a fixed bottom CTA on mobile).

### Random gradients

Use the defined color tokens. Do not add gradients for decoration.
A dark-to-transparent gradient over an image is acceptable if the image requires it for text legibility.
A blue-to-purple gradient because it looks "techy" is not.

### Copying Wix template layouts

The nav-as-a-floating-card in the Aegis Vertex reference is a Wix-specific layout pattern.
Translate the concept (contained nav, visual separation from hero) into an original implementation.
Do not reproduce the exact positioning, proportions, or styling of any Wix component.

### Payment UI patterns

The confirmation page must not look like a payment receipt. No "$0.00" totals, no card icons,
no "Order Summary" headers, no line-item pricing tables. SeatPulse has no payment flow.

### Auth UI patterns

SeatPulse has no login, signup, or account management. Do not include nav "Log In" links,
user avatar menus, session-expired modals, or password fields. Customer identity is
represented by a UUID, not an email + password.

### Generic restaurant website drift

SeatPulse is not a restaurant's marketing site. Do not add:
- "Our Menu" / "Reservations" nav links (in the sense of booking form for a real restaurant).
- Chef biography sections.
- Food review star ratings.
- Yelp/Google Maps embed.
- "Hours & Location" footer sections.
- Restaurant brand copy ("fresh, local ingredients").

Every page element must serve the goal: explaining or demonstrating backend reservation correctness.

### Future features described as implemented

The Future Vision page must clearly label each item as planned. Do not write copy that implies
notification workers, admin dashboards, Stripe integration, or any other planned feature
is currently working. The backend is the source of truth; the frontend must not overclaim.

---

## 7. Reference-to-Page Mapping Summary

| Visual direction | Final approved source | SeatPulse page |
|---|---|---|
| Bright photoreal miniature restaurant scale models (3 concepts); dark premium UI shell | Approved Canva images — third-round PASS | Reservation Create / Slot Selection |
| Warm wood tabletop, bright sunlight, small food detail | Approved Canva images — PASS with correction | Waitlist Join / Waitlist Status |
| Bright ivory still-life, minimal objects (1–2 only), no payment patterns | Approved Canva images — PASS | Reservation Confirmed / Booking Success |
| Bright welcoming architecture/hospitality, daylight + light-shadow, pale ivory + sage | Approved Canva images — PASS | Home / Landing |
| Sunny summer daytime people, outdoor terrace/gathering, blue sky + sunlight | Approved Canva images — third-round PASS | Future Vision / Roadmap |
| Realistic miniature architecture editorial grid, macro photography, varied building types | Approved Canva images — third-round PASS | About SeatPulse / Project Evidence |

Approved Canva pass images are the **primary source of truth** for mood, image direction, and composition.
Earlier reference site screenshots (Wix templates) are superseded by the Canva-approved directions and
should be treated as historical context only. Do not reproduce layouts, exact color systems, or
proprietary imagery from any external template source.
