"""10-dimension A-F job-fit evaluation (deterministic).

Reuses the scorer's components where possible and reads preferences for comp/remote/level
signals. Qualitative dims get a conservative grade + a note for Claude to expand in-session.
"""
from __future__ import annotations
import re

from .scorer import letter_for


def _salary_floor(text: str):
    nums = []
    for m in re.finditer(r"\$?\s?([\d,]{2,})\s?([kK])?", text or ""):
        n = int(m.group(1).replace(",", ""))
        if m.group(2):
            n *= 1000
        if 20000 <= n <= 600000:
            nums.append(n)
    return min(nums) if nums else None


def evaluate(profile: dict, jd: dict, score_result: dict) -> dict:
    c = score_result["components"]
    prefs = (profile.get("preferences") or "").lower()
    pp = profile.get("prefs") or {}
    jd_raw = (jd.get("raw") or "").lower()

    dims = []

    def add(name, sc, note):
        dims.append({"dim": name, "score": sc, "grade": letter_for(sc), "note": note})

    add("Skill match", c["lexical"]["score"],
        f"{len(c['lexical']['matched'])} JD keywords matched.")
    add("Requirement coverage", c["requirement_evidence"]["score"],
        "Requirements with matching evidence bullets.")
    add("Evidence strength", c["evidence_strength"]["score"],
        f"Bullet quality: {c['evidence_strength']['distribution']}.")
    sem = c["semantic"]["score"]
    add("Semantic fit", sem if sem is not None else 60,
        c["semantic"]["status"])

    # comp alignment — use parsed preferences (floor preferred, else target)
    target = pp.get("salary_floor") or pp.get("salary_target") or _salary_floor(prefs)
    jd_floor = _salary_floor(jd.get("salary") or jd_raw)
    if target and jd_floor:
        comp = 90 if jd_floor >= target else 70 if jd_floor >= 0.9 * target else 50
        note = f"JD floor ~${jd_floor:,} vs target ~${target:,}."
    else:
        comp, note = 60, "No clear salary to compare — research needed."
    add("Compensation", comp, note)

    remote_pref = any(w in prefs for w in ("remote", "remote-first"))
    remote_jd = "remote" in jd_raw
    add("Remote fit", 90 if (remote_pref and remote_jd) else 60 if remote_jd else 40,
        "Remote in JD." if remote_jd else "No remote signal in JD.")

    senior_jd = any(w in jd_raw for w in ("senior", "staff", "principal", "lead", "manager"))
    entry_pref = "entry" in (pp.get("seniority", "").lower()) or "junior" in (pp.get("seniority", "").lower())
    if senior_jd and entry_pref:
        add("Level fit", 45, f"Senior+ title vs target '{pp.get('seniority','entry')}' — stretch; lead with a referral.")
    elif senior_jd:
        add("Level fit", 60, "Senior/Staff title — stretch.")
    else:
        add("Level fit", 80, f"Aligned with target seniority '{pp.get('seniority','entry/mid')}'.")

    add("Growth / company signals", 70, "Heuristic — confirm via Exa company research.")

    ghost = 70
    gnote = "Clean posting."
    if "undisclosed" in jd_raw or not (jd.get("salary")):
        ghost, gnote = 55, "No salary band posted — mild ghost-likelihood flag."
    add("Ghost-likelihood (inverse)", ghost, gnote)

    red = 80
    rnote = "No obvious red flags."
    if any(w in jd_raw for w in ("rockstar", "ninja", "wear many hats", "fast-paced environment", "unpaid")):
        red, rnote = 50, "Buzzword/red-flag phrasing present."
    add("Red flags (inverse)", red, rnote)

    overall = round(sum(d["score"] for d in dims) / len(dims))
    return {"overall": overall, "grade": letter_for(overall), "dims": dims}


def to_markdown(ev: dict, jd: dict) -> str:
    lines = [
        f"# Job evaluation — {jd.get('title') or 'role'}  ·  {jd.get('company') or ''}".rstrip(),
        "",
        f"## Overall: {ev['grade']}  ({ev['overall']}/100)",
        "",
        "| Dimension | Grade | Note |",
        "|---|---|---|",
    ]
    for d in ev["dims"]:
        lines.append(f"| {d['dim']} | {d['grade']} | {d['note']} |")
    return "\n".join(lines) + "\n"
