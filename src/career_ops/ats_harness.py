"""ATS harness — five inspectable checks on a generated PDF (pypdf only, no heavy deps).

No fake "98% ATS" number — explicit pass/fail on whether a parser can recover the resume:
  1. text extraction   — real text comes out, no empty pages
  2. section recovery   — Summary / Experience / Skills headers survive
  3. field extraction   — name + email recoverable
  4. layout risk        — no multi-column / tab artifacts in the reading order
  5. round-trip         — most of the resume's own tokens are present in the parsed text
"""
from __future__ import annotations
import re
from pathlib import Path

from . import textutil


def _extract(pdf_path):
    from pypdf import PdfReader
    reader = PdfReader(str(pdf_path))
    pages = [(pg.extract_text() or "") for pg in reader.pages]
    return pages, "\n".join(pages)


def _resume_tokens(resume: dict) -> set[str]:
    parts = [resume.get("name", ""), resume.get("summary", ""), resume.get("skills", "")]
    for e in resume.get("exp", []):
        parts += [e.get("role", ""), e.get("co", "")] + list(e.get("bullets", []))
    toks = set(textutil.tokens(" ".join(parts))) - textutil.STOP
    return {t for t in toks if len(t) > 2}


def run(pdf_path, resume: dict) -> dict:
    pages, text = _extract(pdf_path)
    low = text.lower()
    checks = []

    def chk(name, passed, detail):
        checks.append({"check": name, "passed": bool(passed), "detail": detail})

    # 1 text extraction
    empties = sum(1 for p in pages if len(p.strip()) < 20)
    chk("text_extraction", len(text.strip()) > 120 and empties == 0,
        f"{len(text.strip())} chars across {len(pages)} page(s), {empties} empty")

    # 2 section recovery
    sections = [s for s in ("summary", "experience", "skills") if s in low]
    chk("section_recovery", len(sections) >= 3, f"found: {', '.join(sections) or 'none'}")

    # 3 field extraction
    name_first = (resume.get("name", "").split() or [""])[0].lower()
    has_name = bool(name_first) and name_first in low
    has_email = bool(re.search(r"[\w.\-]+@[\w.\-]+\.\w+", text))
    chk("field_extraction", has_name and has_email,
        f"name={'ok' if has_name else 'missing'}, email={'ok' if has_email else 'missing'}")

    # 4 layout risk (multi-column / tabbed reading order)
    columnar = 0
    for line in text.splitlines():
        gaps = re.findall(r"\S {3,}\S", line)
        if len(gaps) >= 2:
            columnar += 1
    chk("layout_risk", columnar <= 2, f"{columnar} lines look columnar/tabbed (want <=2)")

    # 5 round-trip token recovery
    rtoks = _resume_tokens(resume)
    ptoks = set(textutil.tokens(text))
    recovered = (len(rtoks & ptoks) / len(rtoks)) if rtoks else 0.0
    chk("round_trip", recovered >= 0.75, f"{recovered:.0%} of resume tokens recovered (want >=75%)")

    passed = all(c["passed"] for c in checks)
    return {"pdf": str(pdf_path), "pages": len(pages), "checks": checks, "passed": passed}


def to_markdown(report: dict) -> str:
    lines = [f"# ATS harness — {Path(report['pdf']).name}", "",
             f"**Result: {'PASS' if report['passed'] else 'NEEDS WORK'}**  "
             f"({report['pages']} page(s))", "",
             "| Check | Result | Detail |", "|---|---|---|"]
    for c in report["checks"]:
        lines.append(f"| {c['check']} | {'✅' if c['passed'] else '❌'} | {c['detail']} |")
    return "\n".join(lines) + "\n"
