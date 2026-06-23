"""Tailor the master profile to a JD.

Deterministic relevance ranking selects which existing bullets to surface (never fabricates).
Claude refines wording in-session afterward. Output matches the Console resume shape so it
feeds both the PDF and the Console bridge.
"""
from __future__ import annotations
import re
from collections import defaultdict

from . import textutil


def rank_bullets(profile: dict, jd: dict):
    vocab = profile["vocab"]
    jd_terms = {t.lower() for t in textutil.find_terms(jd["raw"], vocab)}
    jd_tok = set(textutil.tokens(jd["raw"])) - textutil.STOP
    scored = []
    for cb in profile["candidate_bullets"]:
        b_terms = {t.lower() for t in textutil.find_terms(cb["text"], vocab)}
        b_tok = set(textutil.tokens(cb["text"])) - textutil.STOP
        rel = 3 * len(b_terms & jd_terms) + len(b_tok & jd_tok)
        scored.append((rel, cb))
    return scored


def _summary(profile: dict) -> str:
    m = re.search(r"##\s+Professional Identity\s*(.+?)(?:\n##\s|\Z)",
                  profile["all_text"], re.S)
    text = (m.group(1).strip() if m else "").replace("\n", " ")
    text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)  # strip bold
    sents = re.split(r"(?<=[.!?])\s+", text)
    return " ".join(sents[:2]).strip() or "Experienced engineer."


def _skills_line(profile: dict, jd: dict, cap: int = 18) -> str:
    jd_terms = {t.lower() for t in textutil.find_terms(jd["raw"], profile["vocab"])}
    out, seen = [], set()
    for g in profile["skills"]["groups"]:
        for nm, lvl in g["skills"]:
            if nm and (nm.lower() in jd_terms or lvl >= 3) and nm.lower() not in seen:
                seen.add(nm.lower())
                out.append(nm)
    return " · ".join(out[:cap])


def tailor(profile: dict, jd: dict, top_per_role: int = 4) -> dict:
    scored = rank_bullets(profile, jd)
    by_role = defaultdict(list)
    for rel, cb in scored:
        by_role[(cb["role"], cb["company"])].append((rel, cb))

    exp = []
    for r in profile["roles"]:
        if r["kind"] != "work":
            continue
        items = sorted(by_role.get((r["role"], r.get("company", "")), []),
                       key=lambda x: -x[0])[:top_per_role]
        if not items:
            continue
        exp.append({"role": r["role"], "co": r.get("company", ""),
                    "dates": r.get("dates", ""),
                    "bullets": [cb["text"] for _, cb in items]})

    b = profile["basics"]
    contact = " · ".join(x for x in [b.get("location"), b.get("email"), b.get("site")] if x)
    return {"name": b.get("name", "Your Name"), "contact": contact,
            "summary": _summary(profile), "exp": exp,
            "skills": _skills_line(profile, jd)}


def to_markdown(resume: dict) -> str:
    lines = [f"# {resume['name']}", "", resume["contact"], "",
             "## Summary", resume["summary"], "", "## Experience"]
    for e in resume["exp"]:
        head = f"### {e['role']} · {e['co']}".rstrip(" ·")
        if e.get("dates"):
            head += f"  ({e['dates']})"
        lines.append(head)
        lines += [f"- {x}" for x in e["bullets"]]
        lines.append("")
    lines += ["## Skills", resume["skills"], ""]
    return "\n".join(lines)
