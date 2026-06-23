"""Cowork semantic-grading handoff (the 25% semantic component).

The local pipeline cannot run an embedding model (no local LLM, no API key in the MVP), so
it writes a `grading/semantic_request.md` you paste into Cowork. Cowork Claude rates JD
responsibility vs. candidate-bullet relevance and returns an overall 0-100. You drop that
back as `grading/semantic_result.md` and the scorer reads it.
"""
from __future__ import annotations
import re
from pathlib import Path

RESULT_RE = re.compile(r"OVERALL_SEMANTIC\s*[:=]\s*(\d{1,3})", re.I)


def request_path(job_folder) -> Path:
    return Path(job_folder) / "grading" / "semantic_request.md"


def result_path(job_folder) -> Path:
    return Path(job_folder) / "grading" / "semantic_result.md"


def write_request(job_folder, jd: dict, candidate_bullets, top_n: int = 12) -> Path:
    """Emit the grading request. `candidate_bullets` = list of {text,...} (already
    relevance-ranked is ideal). Returns the written path."""
    reqs = jd.get("requirements") or jd.get("bullets") or []
    bullets = [b["text"] if isinstance(b, dict) else str(b) for b in candidate_bullets][:top_n]

    lines = [
        "# Semantic grading request — paste this whole file into Cowork Claude",
        "",
        "**Task:** Rate how well the candidate's evidence bullets semantically cover the",
        "job's responsibilities (meaning, not keyword overlap). Then return ONE line:",
        "",
        "```",
        "OVERALL_SEMANTIC: <0-100>",
        "```",
        "",
        "Optionally add a 1-line rationale and per-responsibility notes. Be conservative;",
        "this is the 25% semantic component of an inspectable match score.",
        "",
        f"## Job: {jd.get('title') or '(untitled)'}  ·  {jd.get('company') or ''}".rstrip(),
        "",
        "### Job responsibilities / requirements",
    ]
    lines += [f"{i+1}. {r}" for i, r in enumerate(reqs)] or ["(none parsed)"]
    lines += ["", "### Candidate evidence bullets"]
    lines += [f"- {b}" for b in bullets] or ["(none)"]
    lines += ["", "---", "Return the `OVERALL_SEMANTIC:` line below this divider:", ""]

    p = request_path(job_folder)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return p


def read_result(job_folder):
    """Return the integer 0-100 from semantic_result.md, or None if not graded yet."""
    p = result_path(job_folder)
    if not p.exists():
        return None
    m = RESULT_RE.search(p.read_text(encoding="utf-8"))
    if not m:
        return None
    return max(0, min(100, int(m.group(1))))
