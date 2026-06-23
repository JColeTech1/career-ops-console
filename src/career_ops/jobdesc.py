"""Parse a job folder's `jd.md` into structured fields used by the scorer/evaluator."""
from __future__ import annotations
import re
from pathlib import Path

_REQ_HEAD = re.compile(
    r"(requirement|qualification|what you'?ll need|what we'?re looking|must[- ]have|"
    r"you have|responsibilit|what you'?ll do|nice to have|preferred)", re.I
)
_BULLET = re.compile(r"^\s*[-*•]\s+(.+)")
_SALARY = re.compile(r"\$\s?[\d,]+\s?[kK]?\s*(?:[-–—]|to)\s*\$?\s?[\d,]+\s?[kK]?|\$\s?[\d,]+\s?[kK]\b")


def load_jd(job_folder) -> dict:
    p = Path(job_folder) / "jd.md"
    raw = p.read_text(encoding="utf-8") if p.exists() else ""
    lines = raw.splitlines()

    title = ""
    m = re.search(r"^#\s+(.+)", raw, re.M)
    if m:
        title = m.group(1).strip()
    cm = re.search(r"(?:^|\n)\s*\*{0,2}(?:company|employer)\*{0,2}\s*[:\-]\s*(.+)", raw, re.I)
    company = cm.group(1).strip().strip("*") if cm else ""

    bullets = [b.group(1).strip() for b in (_BULLET.match(l) for l in lines) if b]

    requirements: list[str] = []
    in_req = False
    for l in lines:
        head = re.match(r"^#{1,6}\s+(.+)|^\s*\*\*(.+?)\*\*\s*:?\s*$", l)
        if head:
            in_req = bool(_REQ_HEAD.search(head.group(1) or head.group(2) or ""))
            continue
        bm = _BULLET.match(l)
        if bm and in_req:
            requirements.append(bm.group(1).strip())
    if not requirements:
        requirements = list(bullets)  # fallback: treat all bullets as requirements

    sm = _SALARY.search(raw)
    salary = sm.group(0).strip() if sm else ""

    return {"raw": raw, "title": title, "company": company,
            "bullets": bullets, "requirements": requirements, "salary": salary}
