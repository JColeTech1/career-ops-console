"""Six-question bullet rubric (deterministic heuristic).

Criteria: (1) what was done, (2) tools used, (3) quantifiers, (4) speed/frequency,
(5) direct impact, (6) business value. A bullet MUST hit #1 to pass at all.
1-2 = weak, 3-4 = strong, 5-6 = excellent. Claude refines wording in-session; this gives
the inspectable baseline and the evidence-strength signal the scorer consumes.
"""
from __future__ import annotations
import re

from . import textutil

CRITERIA = {
    1: "What was done",
    2: "Tools used",
    3: "Quantifiers",
    4: "Speed / frequency",
    5: "Direct impact",
    6: "Business value",
}

_ACTION = re.compile(
    r"^\W*(?:[A-Z][a-z]+ed\b|Built|Led|Designed|Developed|Created|Automated|Architected|"
    r"Shipped|Owned|Integrated|Managed|Implemented|Analyzed|Deployed|Drove|Mentored|"
    r"Diagnosed|Provided|Identified|Validated|Documented)"
)
_NUM = re.compile(r"\d")
_PCT = re.compile(r"\d+\s*%|\bpercent\b", re.I)
_TIME = re.compile(
    r"\b(daily|weekly|monthly|quarterly|hourly|nightly|annually|real[- ]?time|"
    r"per (?:day|week|month|hour|sprint)|in \d+\s*(?:days|weeks|months|hours|min)|"
    r"\d+\s*x\b|twice|fortnightly|sprint)\b", re.I
)
_IMPACT = re.compile(
    r"\b(reduc\w*|cut|increas\w*|improv\w*|boost\w*|sav\w*|grew|grow\w*|accelerat\w*|"
    r"decreas\w*|optimiz\w*|elimin\w*|streamlin\w*|exceed\w*|halv\w*)\b", re.I
)
_VALUE = re.compile(
    r"\$|\b(revenue|cost|customer\w*|client\w*|retention|conversion|churn|roi|sales|"
    r"satisfaction|ticket\w*|sla|uptime|downtime|deploy\w*|latency|stakeholder\w*)\b", re.I
)


def grade_bullet(text: str, vocab) -> dict:
    t = text.lstrip("-*• ").strip()
    hits: set[int] = set()
    if _ACTION.search(t) or re.match(r"^[A-Z][a-z]+", t):
        hits.add(1)
    if textutil.find_terms(t, vocab):
        hits.add(2)
    if _NUM.search(t) or _PCT.search(t):
        hits.add(3)
    if _TIME.search(t):
        hits.add(4)
    if _IMPACT.search(t):
        hits.add(5)
    if _VALUE.search(t):
        hits.add(6)

    n = len(hits)
    if 1 not in hits:
        rating = "weak"
    elif n <= 2:
        rating = "weak"
    elif n <= 4:
        rating = "strong"
    else:
        rating = "excellent"
    missing = [CRITERIA[i] for i in range(1, 7) if i not in hits]
    return {"text": t, "hits": sorted(hits), "rating": rating, "missing": missing,
            "strength": n / 6.0}


def grade_resume(bullets, vocab) -> dict:
    graded = [grade_bullet(b, vocab) for b in bullets]
    dist = {"weak": 0, "strong": 0, "excellent": 0}
    for g in graded:
        dist[g["rating"]] += 1
    mean = sum(g["strength"] for g in graded) / len(graded) if graded else 0.0
    return {"bullets": graded, "distribution": dist, "mean_strength": mean}
