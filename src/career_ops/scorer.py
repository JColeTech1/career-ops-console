"""The 0-100 match score — conservative and fully inspectable.

    total = 35% lexical + 25% semantic + 25% requirement-evidence + 15% evidence-strength

Lexical, requirement-evidence, and evidence-strength are deterministic here. Semantic is
supplied by Cowork (see grading.py); if it isn't graded yet, the total is reported as
PROVISIONAL over the available 75% rather than faking the missing 25%.
"""
from __future__ import annotations

from . import textutil, grading
from .grader import grade_resume

WEIGHTS = {"lexical": 35, "requirement_evidence": 25, "semantic": 25, "evidence_strength": 15}


def letter_for(s: int) -> str:
    return ("A" if s >= 90 else "A-" if s >= 85 else "B+" if s >= 80 else "B" if s >= 75
            else "B-" if s >= 70 else "C+" if s >= 65 else "C" if s >= 60 else "C-")


def _resume_bullets(resume_text: str) -> list[str]:
    out = [l.strip() for l in resume_text.splitlines()
           if l.strip().startswith(("-", "*", "•"))]
    return out


def score(profile: dict, jd: dict, resume_text: str, job_folder=None) -> dict:
    vocab = profile["vocab"]

    # --- 35% lexical coverage ---
    jd_kw = textutil.find_terms(jd["raw"], vocab)
    res_kw = textutil.find_terms(resume_text, vocab)
    matched_kw = sorted(jd_kw & res_kw)
    missing_kw = sorted(jd_kw - res_kw)
    lexical = round(100 * len(matched_kw) / len(jd_kw)) if jd_kw else 0

    # --- 25% requirement-weighted evidence ---
    res_tokens = set(textutil.tokens(resume_text))
    req_detail = []
    covered = 0
    for req in jd["requirements"]:
        rt = set(textutil.tokens(req)) - textutil.STOP
        overlap = len(rt & res_tokens)
        ok = overlap >= max(2, len(rt) // 5)
        covered += 1 if ok else 0
        req_detail.append({"requirement": req, "covered": ok, "overlap": overlap})
    req_score = round(100 * covered / len(jd["requirements"])) if jd["requirements"] else 0

    # --- 15% evidence strength (mean bullet-rubric fraction) ---
    rbul = _resume_bullets(resume_text) or [cb["text"] for cb in profile["candidate_bullets"]]
    gr = grade_resume(rbul, vocab)
    evidence = round(100 * gr["mean_strength"])

    # --- 25% semantic (from Cowork) ---
    sem = grading.read_result(job_folder) if job_folder else None

    components = {
        "lexical": {"weight": 35, "score": lexical,
                    "matched": matched_kw, "missing": missing_kw},
        "requirement_evidence": {"weight": 25, "score": req_score, "detail": req_detail},
        "semantic": {"weight": 25, "score": sem,
                     "status": "graded" if sem is not None else "pending — grade in Cowork"},
        "evidence_strength": {"weight": 15, "score": evidence,
                              "distribution": gr["distribution"]},
    }

    if sem is not None:
        total = round(.35 * lexical + .25 * req_score + .25 * sem + .15 * evidence)
        provisional = False
    else:
        total = round((.35 * lexical + .25 * req_score + .15 * evidence) / .75)
        provisional = True

    return {"total": total, "provisional": provisional, "letter": letter_for(total),
            "components": components}


def to_markdown(result: dict, jd: dict) -> str:
    c = result["components"]
    flag = " *(provisional — semantic pending in Cowork)*" if result["provisional"] else ""
    lines = [
        f"# ATS score — {jd.get('title') or 'role'}  ·  {jd.get('company') or ''}".rstrip(),
        "",
        f"## {result['total']} / 100  ·  {result['letter']}{flag}",
        "",
        "| Component | Weight | Score |",
        "|---|---|---|",
        f"| Lexical coverage | 35% | {c['lexical']['score']} |",
        f"| Requirement evidence | 25% | {c['requirement_evidence']['score']} |",
        f"| Semantic alignment | 25% | {c['semantic']['score'] if c['semantic']['score'] is not None else c['semantic']['status']} |",
        f"| Evidence strength | 15% | {c['evidence_strength']['score']} |",
        "",
        f"**Matched keywords:** {', '.join(c['lexical']['matched']) or '—'}",
        "",
        f"**Missing JD keywords:** {', '.join(c['lexical']['missing']) or '—'}",
        "",
        f"**Bullet distribution:** {c['evidence_strength']['distribution']}",
        "",
        "### Requirement coverage",
    ]
    for d in c["requirement_evidence"]["detail"]:
        mark = "✅" if d["covered"] else "⬜"
        lines.append(f"- {mark} {d['requirement']}")
    if result["provisional"]:
        lines += ["", "> Semantic 25% not yet graded. Paste `grading/semantic_request.md`",
                  "> into Cowork, then drop the result into `grading/semantic_result.md`",
                  "> and re-run for the final number."]
    return "\n".join(lines) + "\n"
