#!/usr/bin/env python3
"""Score pipeline for elenayang.ca (Stage E).

What it does
------------
1. Looks for ``assets/score.pdf``.
2. If the PDF is present, renders its pages to ``assets/score/page-XX.png``
   (PyMuPDF) so the opening can be previewed beside the source scan in
   ``debug/score.html``.
3. Writes ``assets/score.json``: the opening of the solo violin part of
   Tchaikovsky's Violin Concerto in D major, Op. 35, first movement
   (treble clef, 2 sharps, common time): the 18-measure multi-rest followed by
   the first bars of the *Moderato assai* theme (printed bars 27-30 of the
   solo part).

If the PDF is missing, a clearly-labelled placeholder score (D major, two
sharps, short tonic motif, ``"placeholder": true``) is written instead so the
site keeps working with no console errors.

Why a curated transcription?
----------------------------
The supplied PDF is a scanned image (one bitmap per page, no text or vector
layer), so there is no machine-readable notation to extract. Rather than run
an unreliable OMR pass and silently "fix" what it guesses, the opening bars
were read manually from page 1 of the PDF and are stored below. Notes whose
pitch or rhythm could not be read with confidence from the scan carry
``"uncertain": true`` and are kept as read (no auto-correction). The 18-bar
rest is printed in the score as a multi-rest "18" before the solo entry.

Setup
-----
    python -m pip install pymupdf
    python tools/build_score.py            # render pages + write score.json
    python tools/build_score.py --no-pages # only rewrite score.json

Re-run after editing the transcription below or replacing assets/score.pdf.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
PDF = ASSETS / "score.pdf"
PAGES_DIR = ASSETS / "score"
OUT = ASSETS / "score.json"
RENDER_DPI = 100
MAX_PAGES = 19

TITLE = "Tchaikovsky, Violin Concerto in D major, Op. 35"
KEY = {"name": "D major", "sharps": 2, "accidentals": ["F#", "C#"]}
TIME = "4/4"


def n(pitch, duration, *, beats, bar="27", accidental=None, tie=False,
      beam=None, dotted=False, uncertain=False, grace=False, rest=False):
    """One note/rest event. ``beats`` is in quarter-note beats."""
    return {
        "pitch": None if rest else pitch,
        "duration": duration,
        "beats": beats,
        "accidental": accidental,
        "dotted": dotted,
        "tie": tie,
        "beam": beam,
        "grace": grace,
        "rest": rest,
        "uncertain": uncertain,
    }


# --- opening of the solo part, read from page 1 of assets/score.pdf ---------
# Bars 1-18: multi-rest "18". The solo enters at printed bar 19 with a short
# lead-in (bars 19-26, not transcribed here); the Moderato assai theme starts
# on the third system of page 1 (printed bars 27+). Measure numbers for the
# theme are assigned by counting bars per system -> flagged below.
MEASURES = [
    {"number": 1, "multiRest": 18, "notes": []},
    {
        "number": 27,
        "numberUncertain": True,
        "tempo": "Moderato assai, quarter = 80",
        "notes": [
            n("A3", "eighth", beats=0.25, grace=True),
            n("F#4", "eighth", beats=0.5, beam="single"),
            n(None, "eighth", beats=0.5, rest=True),
            n("C#5", "half", beats=2.0),
            n("D4", "16th", beats=0.25, beam="start"),
            n("D4", "16th", beats=0.25, beam="middle"),
            n("F#4", "16th", beats=0.25, beam="middle"),
            n("A4", "16th", beats=0.25, beam="end"),
        ],
    },
    {
        "number": 28,
        "numberUncertain": True,
        "notes": [
            n("D4", "quarter", beats=1.5, dotted=True, uncertain=True),
            n("F#4", "eighth", beats=0.5, beam="single"),
            n("E4", "quarter", beats=1.0, uncertain=True),
            n("F#4", "quarter", beats=1.0, uncertain=True),
        ],
    },
    {
        "number": 29,
        "numberUncertain": True,
        "notes": [
            n("B3", "eighth", beats=0.25, grace=True, uncertain=True),
            n("G4", "eighth", beats=0.5, beam="single", uncertain=True),
            n(None, "eighth", beats=0.5, rest=True, uncertain=True),
            n("F#4", "quarter", beats=1.0, uncertain=True),
            n("A4", "quarter", beats=1.5, dotted=True, uncertain=True),
            n("F#4", "16th", beats=0.25, beam="start", uncertain=True),
            n("A4", "16th", beats=0.25, beam="end", uncertain=True),
        ],
    },
    {
        "number": 30,
        "numberUncertain": True,
        "notes": [
            n("B4", "quarter", beats=1.5, dotted=True, uncertain=True),
            n("A4", "eighth", beats=0.5, beam="start", uncertain=True),
            n("B4", "eighth", beats=0.5, beam="end", uncertain=True),
            n("C#5", "eighth", beats=0.5, beam="start", uncertain=True),
            n("D5", "eighth", beats=0.5, beam="end", uncertain=True),
            n("E5", "quarter", beats=1.0, uncertain=True),
        ],
    },
]

PLACEHOLDER_MEASURES = [
    {"number": 1, "notes": [
        n("D4", "quarter", beats=1.0),
        n("F#4", "quarter", beats=1.0),
        n("A4", "quarter", beats=1.0),
        n("D5", "quarter", beats=1.0),
    ]},
    {"number": 2, "notes": [
        n("D5", "half", beats=2.0),
        n("A4", "quarter", beats=1.0),
        n("F#4", "quarter", beats=1.0),
    ]},
    {"number": 3, "notes": [
        n("G4", "eighth", beats=0.5, beam="single"),
        n("A4", "eighth", beats=0.5, beam="single"),
        n("B4", "quarter", beats=1.0),
        n("A4", "quarter", beats=1.0),
        n("F#4", "quarter", beats=1.0),
    ]},
    {"number": 4, "notes": [
        n("E4", "quarter", beats=1.0),
        n("F#4", "quarter", beats=1.0),
        n("D4", "half", beats=2.0),
    ]},
]


def build_placeholder(reason: str) -> dict:
    return {
        "title": TITLE,
        "credit": TITLE,
        "placeholder": True,
        "placeholderNote": reason,
        "source": None,
        "sourcePage": None,
        "clef": "treble",
        "keySignature": KEY,
        "timeSignature": TIME,
        "beats": 4,
        "beatType": 4,
        "tempo": [{"marking": "placeholder motif (clearly marked)", "beat": 4, "bpm": 80}],
        "tempoMarkings": [],
        "measures": PLACEHOLDER_MEASURES,
        "transcription": {
            "method": "placeholder",
            "notes": "Placeholder D-major motif (2 sharps). No score.pdf was found, so this is NOT Tchaikovsky's music.",
            "uncertainCount": 0,
        },
    }


def build_real() -> dict:
    measures = json.loads(json.dumps(MEASURES))
    uncertain = 0
    note_count = 0
    for m in measures:
        for ev in m["notes"]:
            if ev.get("uncertain"):
                uncertain += 1
            if not ev.get("rest") and not ev.get("grace"):
                note_count += 1
    total_measures = 18 + len([m for m in measures if m.get("notes")])
    return {
        "title": TITLE,
        "credit": TITLE,
        "placeholder": False,
        "source": "assets/score.pdf",
        "sourcePage": 1,
        "clef": "treble",
        "keySignature": KEY,
        "timeSignature": TIME,
        "beats": 4,
        "beatType": 4,
        "tempo": [
            {"marking": "Allegro moderato", "beat": 4, "bpm": 126},
            {"marking": "Moderato assai", "beat": 4, "bpm": 80},
        ],
        "tempoMarkings": ["Allegro moderato", "Moderato assai"],
        "excerpt": {
            "printedMeasures": "1-18 (multi-rest 18), 27-30 (opening of Moderato assai theme)",
            "transcribedMeasures": total_measures,
            "note": "mechanics: measures 19-26 are the fast lead-in on the same page and are left out; the theme's absolute bar numbers are counted from 4 bars per system and flagged numberUncertain.",
        },
        "measures": measures,
        "transcription": {
            "method": "manual transcription from a scanned PDF (no text/notation layer in the source)",
            "notes": "pitches/rhythms read by hand from page 1; uncertain entries are marked uncertain=true and were NOT auto-corrected.",
            "uncertainCount": uncertain,
            "verifiedNoteCount": note_count - sum(1 for m in measures for ev in m["notes"] if ev.get("uncertain") and not ev.get("rest") and not ev.get("grace")),
            "noteCount": note_count,
            "omr": "not automatic: the PDF pages are scanned bitmaps, so an OMR pass would guess. Replace MEASURES in tools/build_score.py after verifying against the scan.",
        },
    }


def render_pages() -> None:
    import pymupdf  # pip install pymupdf

    PAGES_DIR.mkdir(parents=True, exist_ok=True)
    for old in PAGES_DIR.glob("page-*.png"):
        old.unlink()
    doc = pymupdf.open(PDF)
    count = min(doc.page_count, MAX_PAGES)
    for i in range(count):
        pix = doc[i].get_pixmap(dpi=RENDER_DPI, colorspace=pymupdf.csGRAY)
        out = PAGES_DIR / f"page-{i + 1:02d}.png"
        pix.save(str(out))
        print(f"  rendered {out.relative_to(ROOT).as_posix()} ({pix.width}x{pix.height})")
    print(f"  {doc.page_count} page(s) in PDF, {count} rendered")


def main() -> int:
    write_pages = "--no-pages" not in sys.argv
    force_placeholder = "--placeholder" in sys.argv

    has_pdf = PDF.exists() and PDF.stat().st_size > 0
    if has_pdf and not force_placeholder:
        try:
            if write_pages:
                render_pages()
            score = build_real()
            print(f"score.pdf found -> wrote {OUT.relative_to(ROOT).as_posix()} (real transcription)")
        except ImportError:
            print("! PyMuPDF is not installed (python -m pip install pymupdf); writing score.json without rendering pages")
            score = build_real()
        except Exception as exc:  # pragma: no cover - defensive
            print(f"! could not render score.pdf ({exc}); writing score.json from the stored transcription")
            score = build_real()
    else:
        reason = (
            "assets/score.pdf is missing"
            if not has_pdf
            else "--placeholder requested"
        )
        score = build_placeholder(f"{reason}; using the clearly marked D-major placeholder motif.")
        print(f"! {reason} -> wrote PLACEHOLDER score.json")

    OUT.write_text(json.dumps(score, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"  measures: {len(score['measures'])}, placeholder: {score['placeholder']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
