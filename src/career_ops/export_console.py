"""Bridge: turn real job runs into the Console's data override.

Scans `career-private/jobs/*/` for `ats_score.json` (+ `resume_tailored.json`), combines
them with the profile and any STAR stories, and emits a `window.CAREER_DATA` override.

Safety: by default writes `console-data/data.generated.js` and prints a copy hint — it never
silently overwrites a hand-curated `data.local.js`. Pass force=True (CLI: --force) to write
`data.local.js` directly. Only keys we actually have are emitted, so missing ones fall back
to the public demo (or your curated file).
"""
from __future__ import annotations
import json
import re
from pathlib import Path

from . import profile as profile_mod

# Console story-tab keys <- private story folder names
STORY_DIR_TO_KEY = {
    "technical_leadership": "technical_leadership",
    "architectural_decisions": "architectural_failures",
    "agile_and_delivery": "agile_transformations",
}


def _verdict(total: int) -> str:
    return "apply" if total >= 80 else "stretch" if total >= 65 else "skip"


def _slug(s: str) -> str:
    return "".join(ch.lower() if ch.isalnum() else "-" for ch in (s or "job")).strip("-")


def _parse_story(md: str):
    """Best-effort STAR parse. Returns a Console story dict or None if there's no real content."""
    title_m = re.search(r"^#\s+(.+)", md, re.M)
    if not title_m:
        return None
    fields = {}
    for label in ("Situation", "Task", "Action", "Result"):
        m = re.search(rf"\*?\*?{label}\*?\*?\s*[:\-]\s*(.+)", md, re.I)
        if not m:
            m = re.search(rf"^\s*{label[0]}\s*[:\-]\s*(.+)", md, re.I | re.M)
        if m:
            fields[label[0].lower()] = m.group(1).strip()
    if not fields:
        return None  # an empty template (README) — skip
    strength = "excellent" if re.search(r"\bexcellent\b", md, re.I) else "strong"
    bullets = len(re.findall(r"^\s*[-*]\s+", md, re.M)) or 3
    return {"title": title_m.group(1).strip(), "strength": strength,
            "s": fields.get("s", ""), "t": fields.get("t", ""),
            "a": fields.get("a", ""), "r": fields.get("r", ""), "bullets": bullets}


def _story_map(root: Path) -> dict:
    out: dict[str, list] = {}
    sdir = root / "stories"
    if not sdir.exists():
        return out
    for folder, key in STORY_DIR_TO_KEY.items():
        for md in sorted((sdir / folder).glob("*.md")):
            if md.name.lower() == "readme.md":
                continue
            story = _parse_story(md.read_text(encoding="utf-8"))
            if story:
                out.setdefault(key, []).append(story)
    return out


def build_data(private_root) -> dict:
    root = Path(private_root)
    prof = profile_mod.load_profile(root)
    b = prof["basics"]

    jobs, best = [], None
    for jdir in sorted((root / "jobs").glob("*")):
        sj = jdir / "ats_score.json"
        if not sj.exists():
            continue
        data = json.loads(sj.read_text(encoding="utf-8"))
        comp = data.get("components", {})
        total = data.get("total", 0)
        jobs.append({
            "id": _slug(data.get("company") or jdir.name),
            "company": data.get("company") or jdir.name,
            "title": data.get("title") or "",
            "loc": data.get("loc", ""), "ats": data.get("ats", "—"),
            "stage": "scored", "verdict": _verdict(total),
            "ghost": data.get("ghost", 10), "salary": data.get("salary", ""),
            "posted": data.get("posted", "recent"), "account": "primary",
            "sub": {
                "skill": comp.get("lexical", {}).get("score", 0),
                "req": comp.get("requirement_evidence", {}).get("score", 0),
                "semantic": comp.get("semantic", {}).get("score") or 0,
                "tool": comp.get("evidence_strength", {}).get("score", 0),
                "evidence": comp.get("evidence_strength", {}).get("score", 0),
            },
            "match": total,
        })
        rj = jdir / "resume_tailored.json"
        if rj.exists() and (best is None or total > best[0]):
            best = (total, json.loads(rj.read_text(encoding="utf-8")))

    work = [r for r in prof["roles"] if r["kind"] == "work"]
    projects = [r for r in prof["roles"] if r["kind"] == "project"]

    out = {
        "careerStats": [
            {"value": str(len(work)), "label": "roles"},
            {"value": str(len(projects)), "label": "projects"},
            {"value": str(len(prof["skills"]["tokens"])), "label": "skills"},
            {"value": str(len(prof["skills"]["certs"])), "label": "certifications"},
        ],
        "profile": {
            "name": b.get("name", ""),
            "title": (prof["prefs"].get("seniority") and "Data Analyst & AI Engineer") or "Data Analyst & AI Engineer",
            "loc": b.get("location", ""), "email": b.get("email", ""), "site": b.get("site", ""),
        },
        "skillGroups": prof["skills"]["groups"],
    }
    stories = _story_map(root)
    if stories:
        out["storyMap"] = stories
    if jobs:
        out["jobs"] = jobs
    if best:
        out["resume"] = best[1]
    return out


def export(private_root, out_path=None, force: bool = False) -> Path:
    root = Path(private_root)
    if out_path:
        out_path = Path(out_path)
    else:
        name = "data.local.js" if force else "data.generated.js"
        out_path = root / "console-data" / name
    out_path.parent.mkdir(parents=True, exist_ok=True)
    body = json.dumps(build_data(root), indent=2, ensure_ascii=False)
    js = ("/* AUTO-GENERATED by career_ops.export_console — real data, do NOT publish. */\n"
          "window.CAREER_DATA = Object.assign({}, window.CAREER_DATA, " + body + ");\n")
    out_path.write_text(js, encoding="utf-8")
    return out_path
