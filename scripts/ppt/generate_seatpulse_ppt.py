#!/usr/bin/env python3
"""
Generate SeatPulse portfolio PPTX.
Output: docs/ppt/seatpulse-current-state-and-next-phase.pptx
Usage:  python scripts/ppt/generate_seatpulse_ppt.py

Requires: python-pptx  (pip install python-pptx)
"""
from pathlib import Path
import sys

try:
    from pptx import Presentation
    from pptx.util import Inches, Pt
    from pptx.dml.color import RGBColor
    from pptx.enum.text import PP_ALIGN
except ImportError:
    sys.exit("ERROR: python-pptx not found — pip install python-pptx")

# ── Design tokens (matching SeatPulse frontend palette) ───────────────────────
C_NAVY     = RGBColor(0x1E, 0x23, 0x30)
C_ORANGE   = RGBColor(0xE0, 0x7B, 0x39)
C_IVORY    = RGBColor(0xFA, 0xFA, 0xF8)
C_MUTED_BG = RGBColor(0xF0, 0xEB, 0xE3)
C_TEXT     = RGBColor(0x1A, 0x1A, 0x1A)
C_MUTED    = RGBColor(0x6B, 0x6B, 0x6B)
C_DIM      = RGBColor(0xA8, 0xAE, 0xBF)
C_WHITE    = RGBColor(0xFF, 0xFF, 0xFF)
C_GREEN    = RGBColor(0x2E, 0x7D, 0x52)
C_DARK_DIM = RGBColor(0x5C, 0x63, 0x7A)
C_BORDER   = RGBColor(0xE5, 0xE0, 0xD8)

FOOTER = "SeatPulse — correctness-first reservation backend"

# ── Slide geometry ─────────────────────────────────────────────────────────────
W  = Inches(13.333)   # 16:9 widescreen
H  = Inches(7.5)
ML = Inches(0.7)      # left margin
MR = Inches(0.7)      # right margin
CW = W - ML - MR      # content width


# ── Low-level helpers ──────────────────────────────────────────────────────────

def _blank_layout(prs):
    for layout in prs.slide_layouts:
        if layout.name == "Blank":
            return layout
    return prs.slide_layouts[-1]


def new_slide(prs):
    return prs.slides.add_slide(_blank_layout(prs))


def set_bg(slide, color: RGBColor):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_rect(slide, left, top, width, height, fill_color: RGBColor, no_line=True):
    shape = slide.shapes.add_shape(1, left, top, width, height)
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    if no_line:
        shape.line.fill.background()
    return shape


def add_text(slide, text, left, top, width, height,
             size=14, bold=False, italic=False,
             color: RGBColor = None, align=PP_ALIGN.LEFT, wrap=True):
    box = slide.shapes.add_textbox(left, top, width, height)
    tf  = box.text_frame
    tf.word_wrap = wrap
    p   = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text       = text
    run.font.size  = Pt(size)
    run.font.bold  = bold
    run.font.italic = italic
    run.font.color.rgb = color or C_TEXT
    return box


def add_bullets(slide, items, left, top, width, height,
                size=13, color: RGBColor = None, bullet_char="·"):
    box = slide.shapes.add_textbox(left, top, width, height)
    tf  = box.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.space_before = Pt(5)
        run = p.add_run()
        run.text = f"{bullet_char}  {item}"
        run.font.size = Pt(size)
        run.font.color.rgb = color or C_TEXT
    return box


def add_footer(slide, is_dark=False):
    color = C_DARK_DIM if is_dark else C_MUTED
    add_text(
        slide, FOOTER,
        ML, H - Inches(0.45), CW, Inches(0.35),
        size=8, color=color, align=PP_ALIGN.CENTER
    )


def add_section_divider(slide, is_dark=False):
    """Thin horizontal rule above footer."""
    color = RGBColor(0x2E, 0x35, 0x48) if is_dark else C_BORDER
    add_rect(slide, ML, H - Inches(0.52), CW, Inches(0.01), fill_color=color)


# ── Slide templates ────────────────────────────────────────────────────────────

def title_slide(prs, title, subtitle, tags=None):
    """Dark navy full-bleed title slide."""
    slide = new_slide(prs)
    set_bg(slide, C_NAVY)

    # Orange left accent bar
    add_rect(slide, Inches(0), Inches(0), Inches(0.09), H, C_ORANGE)

    # Title
    add_text(slide, title,
             ML, Inches(1.9), CW, Inches(1.9),
             size=46, bold=True, color=C_WHITE)

    # Subtitle
    add_text(slide, subtitle,
             ML, Inches(3.9), CW, Inches(0.85),
             size=18, color=C_DIM)

    # Tags / tech stack line
    if tags:
        add_text(slide, tags,
                 ML, Inches(4.85), CW, Inches(0.5),
                 size=12, color=C_ORANGE)

    add_section_divider(slide, is_dark=True)
    add_footer(slide, is_dark=True)
    return slide


def content_slide(prs, section_label, title, bullets,
                  body=None, section_color: RGBColor = None):
    """Light ivory content slide with section eyebrow, title, and bullets."""
    slide = new_slide(prs)
    set_bg(slide, C_IVORY)

    # Orange left accent bar
    add_rect(slide, Inches(0), Inches(0), Inches(0.07), H, C_ORANGE)

    sc = section_color or C_ORANGE

    # Section eyebrow
    add_text(slide, section_label.upper(),
             ML, Inches(0.45), CW, Inches(0.38),
             size=10, bold=True, color=sc)

    # Thin separator under eyebrow
    add_rect(slide, ML, Inches(0.88), Inches(1.8), Inches(0.025), fill_color=sc)

    # Title
    add_text(slide, title,
             ML, Inches(1.0), CW, Inches(1.1),
             size=27, bold=True, color=C_NAVY)

    bullet_top = Inches(2.25)

    # Optional body paragraph (italic intro)
    if body:
        add_text(slide, body,
                 ML, bullet_top, CW, Inches(0.9),
                 size=13, italic=True, color=C_MUTED)
        bullet_top += Inches(0.95)

    # Bullets
    if bullets:
        add_bullets(slide, bullets,
                    ML, bullet_top, CW, H - bullet_top - Inches(0.65),
                    size=13, color=C_TEXT)

    add_section_divider(slide)
    add_footer(slide)
    return slide


def closing_slide(prs, title, bullets):
    """Dark navy closing/summary slide."""
    slide = new_slide(prs)
    set_bg(slide, C_NAVY)

    add_rect(slide, Inches(0), Inches(0), Inches(0.09), H, C_ORANGE)

    add_text(slide, "Summary".upper(),
             ML, Inches(0.45), CW, Inches(0.38),
             size=10, bold=True, color=C_ORANGE)

    add_rect(slide, ML, Inches(0.88), Inches(1.8), Inches(0.025), fill_color=C_ORANGE)

    add_text(slide, title,
             ML, Inches(1.0), CW, Inches(1.1),
             size=27, bold=True, color=C_WHITE)

    add_bullets(slide, bullets,
                ML, Inches(2.25), CW, H - Inches(2.9),
                size=13, color=C_DIM)

    add_section_divider(slide, is_dark=True)
    add_footer(slide, is_dark=True)
    return slide


# ── Slide definitions ──────────────────────────────────────────────────────────

SLIDES = [
    # ── Slide 1 — Title ───────────────────────────────────────────────────────
    {
        "type": "title",
        "title": "SeatPulse",
        "subtitle": "Correctness-first restaurant reservation and waitlist backend",
        "tags": "FastAPI  ·  PostgreSQL  ·  Docker  ·  High-concurrency reservation correctness",
    },
    # ── Slide 2 — Problem ─────────────────────────────────────────────────────
    {
        "type": "content",
        "section": "Product",
        "title": "Restaurant reservations fail when concurrency is ignored",
        "bullets": [
            "Multiple users can request the last seat simultaneously",
            "Naive CRUD allows slot overselling — confirmed count exceeds capacity",
            "Waitlist promotion must be fair, deterministic, and atomic",
            "Demo value comes from proving correctness, not just showing screens",
        ],
    },
    # ── Slide 3 — Product Positioning ─────────────────────────────────────────
    {
        "type": "content",
        "section": "Product",
        "title": "What SeatPulse is",
        "body": (
            "SeatPulse is a practical restaurant reservation and waitlist system "
            "powered by a correctness-first FastAPI + PostgreSQL backend."
        ),
        "bullets": [
            "Customer-facing reservation and waitlist flow",
            "Backend owns all capacity accounting and state transitions",
            "Frontend visualizes backend decisions and evidence",
            "Not a marketplace, not a payment app",
        ],
    },
    # ── Slide 4 — Backend Architecture ────────────────────────────────────────
    {
        "type": "content",
        "section": "Backend",
        "title": "Backend architecture",
        "bullets": [
            "FastAPI API layer → PostgreSQL transaction boundary",
            "restaurant_slots table is the capacity source of truth",
            "Reservation statuses: confirmed · waitlisted · cancelled",
            "slot_full and waitlist_full are creation outcomes — not persisted statuses",
            "Docker Compose local environment",
        ],
    },
    # ── Slide 5 — Anti-Oversell Strategy ──────────────────────────────────────
    {
        "type": "content",
        "section": "Backend",
        "title": "Anti-oversell strategy",
        "bullets": [
            "SELECT … FOR UPDATE locks the restaurant_slots row for the duration of the transaction",
            "Idempotency pre-check runs before slot_full / duplicate checks",
            "Only confirmed reservations count toward the slot capacity",
            "Insert (confirmed or waitlisted) runs inside the same transaction as the lock",
            "DB invariant: confirmed_count ≤ capacity — enforced on every write",
        ],
    },
    # ── Slide 6 — Cancellation and FIFO Promotion ─────────────────────────────
    {
        "type": "content",
        "section": "Backend",
        "title": "Cancellation and FIFO promotion",
        "bullets": [
            "Cancelling a confirmed reservation releases one confirmed seat",
            "Oldest waitlisted entry may be promoted — ORDER BY created_at ASC, id ASC",
            "Promotion is atomic within the same transaction as the cancellation",
            "Cancelling a waitlisted reservation does not trigger promotion",
            "Cancel endpoint (POST /reservations/{id}/cancel) returns the cancelled record only",
        ],
    },
    # ── Slide 7 — Evidence ────────────────────────────────────────────────────
    {
        "type": "content",
        "section": "Evidence",
        "title": "Correctness evidence",
        "section_color": C_GREEN,
        "bullets": [
            "pytest integration suite: 19 passed, 1 warning",
            "5 test files: concurrency, idempotency, cancellation, waitlist, waitlist concurrency",
            "DB invariant query: confirmed_count ≤ capacity — expected result: 0 rows",
            "JMeter load test plan included as supplementary evidence — not the sole correctness proof",
            "pytest concurrency and idempotency tests are the primary evidence",
        ],
    },
    # ── Slide 8 — Frontend Demo Console ───────────────────────────────────────
    {
        "type": "content",
        "section": "Frontend",
        "title": "Frontend demo console",
        "bullets": [
            "Home — product entry with CapacityMeter overview and venue selector",
            "Reservation — 3-step flow: choose venue → pick slot → submit/view result",
            "Waitlist — FIFO queue display and waitlist promotion explanation",
            "Confirmation — mock/hybrid scenario selector with backend semantics",
            "About/Evidence — pytest results, DB invariant, architecture overview",
            "Future Roadmap — honest proposed / planned / not-started distinction",
        ],
    },
    # ── Slide 9 — Prompt Progress ─────────────────────────────────────────────
    {
        "type": "content",
        "section": "Frontend",
        "title": "Frontend completion: Prompts 12–17",
        "bullets": [
            "Prompt 12: Mock API adapter skeleton and repository pattern",
            "Prompt 13: Product positioning pivot — reservation system first",
            "Prompt 14: Backend API contract audit and gap documentation",
            "Prompt 15: Limited live POST /reservations integration (VITE_API_MODE=live)",
            "Prompt 16: Cancellation and FIFO waitlist promotion demo flow",
            "Prompt 17: CSS-based venue visual placeholders — no external image dependencies",
        ],
    },
    # ── Slide 10 — Current Limitations ────────────────────────────────────────
    {
        "type": "content",
        "section": "Current State",
        "title": "Current limitations — honest assessment",
        "bullets": [
            "Confirmation page is mock/hybrid — GET /reservations/{id} does not exist",
            "SlotRead response lacks confirmed_count / waitlisted_count — CapacityMeter stays mock",
            "Mock slot IDs are slugs, not UUIDs — end-to-end live create → cancel is blocked",
            "Frontend still needs real backend slot UUIDs for full live integration",
            "Google Sheets, notification outbox, deployment/security QA: planned, not complete",
        ],
    },
    # ── Slide 11 — Next Phase ─────────────────────────────────────────────────
    {
        "type": "content",
        "section": "Next Phase",
        "title": "Next phase — Prompts 19–23",
        "bullets": [
            "Prompt 19: Reservation lookup + secure cancel token",
            "Prompt 20: Google Sheets reservation operations mirror (lightweight back-office view)",
            "Prompt 21: Google Sheets restaurant / slot schedule import or sync",
            "Prompt 22: External payment and notification boundary design",
            "Prompt 23: Deployment, security, and operational QA",
        ],
    },
    # ── Slide 12 — Reviewer Summary ───────────────────────────────────────────
    {
        "type": "closing",
        "title": "Reviewer-friendly summary",
        "bullets": [
            "SeatPulse demonstrates transaction-safe reservation creation under concurrency",
            "PostgreSQL row locks (SELECT … FOR UPDATE) prevent slot overselling",
            "Waitlist promotion is FIFO and deterministic — enforced by the backend",
            "Evidence: pytest correctness tests + DB invariant checks + JMeter supplementary",
            "Frontend is a demo console — it visualizes backend correctness honestly",
        ],
    },
]


# ── Main ───────────────────────────────────────────────────────────────────────

def build_prs():
    prs = Presentation()
    prs.slide_width  = W
    prs.slide_height = H

    for spec in SLIDES:
        kind = spec["type"]

        if kind == "title":
            title_slide(prs,
                        title    = spec["title"],
                        subtitle = spec["subtitle"],
                        tags     = spec.get("tags"))

        elif kind == "content":
            sc = spec.get("section_color")
            content_slide(prs,
                          section_label  = spec["section"],
                          title          = spec["title"],
                          bullets        = spec.get("bullets", []),
                          body           = spec.get("body"),
                          section_color  = sc)

        elif kind == "closing":
            closing_slide(prs,
                          title   = spec["title"],
                          bullets = spec.get("bullets", []))

    return prs


def main():
    out_path = Path(__file__).resolve().parents[2] / "docs" / "ppt" / \
               "seatpulse-current-state-and-next-phase.pptx"
    out_path.parent.mkdir(parents=True, exist_ok=True)

    prs = build_prs()
    prs.save(str(out_path))

    slide_count = len(prs.slides)
    print(f"OK  Generated {slide_count} slides")
    print(f"    {out_path}")
    print(f"    Size: {out_path.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
