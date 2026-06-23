"""Load the candidate's source of truth from the private repo.

Reads `data/master_profile.md` (work + projects), `data/skills.yaml` (structured), and
`data/preferences.md`. Returns one `profile` dict consumed by every other module.
"""
from __future__ import annotations
import os
import re
from pathlib import Path

import yaml

LEVEL = {"advanced": 3, "intermediate": 2, "beginner-intermediate": 1, "beginner": 1}

# Console group label -> skills.yaml key
SKILL_GROUPS = [
    ("Languages", "languages"),
    ("Data & BI", "bi_and_visualization"),
    ("Python", "python_libraries"),
    ("AI / LLM", "ai_llm"),
    ("Cloud & infra", "cloud_infra"),
    ("Databases", "databases"),
    ("Backend & APIs", "backend_api"),
    ("Frontend & mobile", "frontend_mobile"),
    ("Cybersecurity", "cybersecurity"),
    ("CRM & business", "crm_business"),
]


def find_private_root(start) -> Path:
    """Walk up from `start` to find the career-private root (has data/master_profile.md).
    Honors CAREER_OPS_PRIVATE if set."""
    env = os.environ.get("CAREER_OPS_PRIVATE")
    if env and (Path(env) / "data" / "master_profile.md").exists():
        return Path(env).resolve()
    p = Path(start).resolve()
    for cand in [p, *p.parents]:
        if (cand / "data" / "master_profile.md").exists():
            return cand
        # also try a sibling career-private (when start is a job folder under it)
        sib = cand / "career-private"
        if (sib / "data" / "master_profile.md").exists():
            return sib.resolve()
    raise FileNotFoundError(
        f"Could not locate career-private (data/master_profile.md) from {start}"
    )


def parse_basics(md: str) -> dict:
    b = {}
    for key, field in [("Name", "name"), ("Location", "location"),
                       ("Email", "email"), ("LinkedIn", "site")]:
        m = re.search(r"\*\*" + key + r":\*\*\s*(.+)", md)
        if m:
            b[field] = m.group(1).strip()
    # title: first line of Professional Identity is prose; leave title to caller/JD
    return b


def parse_experience(md: str) -> list[dict]:
    """Pull roles (Work Experience) and projects, each with their bullets."""
    roles: list[dict] = []
    section = None
    cur = None
    for line in md.splitlines():
        h2 = re.match(r"^##\s+(.*)", line)
        if h2:
            if cur:
                roles.append(cur)
                cur = None
            section = h2.group(1).strip().lower()
            continue
        h3 = re.match(r"^###\s+(.*)", line)
        if h3 and section and ("experience" in section or "project" in section):
            if cur:
                roles.append(cur)
            cur = {"role": h3.group(1).strip(), "company": "", "dates": "",
                   "bullets": [], "kind": "project" if "project" in section else "work"}
            continue
        if cur is not None:
            meta = re.match(r"^\*\*(.+?)\*\*\s*\|\s*(.*)", line)
            if meta and not cur["company"]:
                cur["company"] = meta.group(1).strip()
                parts = [s.strip() for s in (meta.group(1) + "|" + meta.group(2)).split("|")]
                cur["dates"] = parts[-1] if len(parts) > 1 else ""
                continue
            stack = re.match(r"^\*\*Stack:\*\*\s*(.+)", line)
            if stack:
                cur["stack"] = stack.group(1).strip()
                continue
            bullet = re.match(r"^[-*]\s+(.+)", line)
            if bullet:
                cur["bullets"].append(bullet.group(1).strip())
    if cur:
        roles.append(cur)
    return [r for r in roles if r["bullets"]]


def parse_skills(path: Path) -> dict:
    data = yaml.safe_load(Path(path).read_text(encoding="utf-8")) or {}
    groups: list[dict] = []
    tokens: set[str] = set()
    levels: dict[str, int] = {}

    def add(name, lvl=None):
        if not name:
            return
        tokens.add(str(name).lower())
        if lvl:
            levels[str(name)] = lvl

    for label, key in SKILL_GROUPS:
        gs = []
        for it in data.get(key) or []:
            if isinstance(it, dict):
                nm = it.get("name")
                lvl = LEVEL.get(str(it.get("level", "")).lower(), 2)
            else:
                nm, lvl = it, 2
            add(nm, lvl)
            if nm:
                gs.append([nm, lvl])
        if gs:
            groups.append({"name": label, "skills": gs})

    for key in ("data_analysis", "soft_skills"):
        for it in data.get(key) or []:
            add(it)

    certs = [c.get("name") if isinstance(c, dict) else c
             for c in (data.get("certifications") or [])]
    for c in certs:
        add(c)

    bank = data.get("ats_keyword_bank") or {}
    bank_terms: set[str] = set()
    for v in bank.values():
        for t in v or []:
            bank_terms.add(t)

    return {"groups": groups, "tokens": tokens, "levels": levels,
            "certs": certs, "keyword_bank": bank, "bank_terms": bank_terms}


def _money(text: str):
    """First plausible salary in `text` as an int (handles $80,000 and $70K)."""
    for m in re.finditer(r"\$\s?([\d,]{2,})\s?([kK])?", text or ""):
        n = int(m.group(1).replace(",", ""))
        if m.group(2):
            n *= 1000
        if 20000 <= n <= 600000:
            return n
    return None


def parse_preferences(md: str) -> dict:
    """Pull structured target signals from preferences.md for the evaluator."""
    out = {"salary_target": None, "salary_floor": None, "seniority": "",
           "remote": False, "role_keywords": []}
    mt = re.search(r"Target Salary\D*(\$[\d,kK]+)", md)
    if mt:
        out["salary_target"] = _money(mt.group(1))
    mf = re.search(r"(\$\s?\d[\d,]*\s?[kK]?)\s*\+?\s*(?:base|hard floor|floor)", md, re.I)
    if mf:
        out["salary_floor"] = _money(mf.group(1))
    ms = re.search(r"Seniority\W+\|?\s*([^\n|]+)", md)
    if ms:
        out["seniority"] = ms.group(1).strip()
    out["remote"] = bool(re.search(r"\bremote\b", md, re.I))
    kb = re.search(r"Role Keywords to Track\s*```(.+?)```", md, re.S)
    if kb:
        out["role_keywords"] = [k.strip() for k in re.split(r"[,\n]", kb.group(1)) if k.strip()]
    return out


def load_profile(private_root) -> dict:
    root = Path(private_root)
    md = (root / "data" / "master_profile.md").read_text(encoding="utf-8")
    basics = parse_basics(md)
    roles = parse_experience(md)
    skills = parse_skills(root / "data" / "skills.yaml")
    prefs_path = root / "data" / "preferences.md"
    prefs = prefs_path.read_text(encoding="utf-8") if prefs_path.exists() else ""
    prefs_parsed = parse_preferences(prefs)

    candidate_bullets = [
        {"text": b, "role": r["role"], "company": r.get("company", ""), "kind": r["kind"]}
        for r in roles for b in r["bullets"]
    ]
    vocab = (set(skills["tokens"])
             | {str(t).lower() for t in skills["bank_terms"]}
             | {str(c).lower() for c in skills["certs"]})

    return {"basics": basics, "roles": roles, "skills": skills, "preferences": prefs,
            "prefs": prefs_parsed, "candidate_bullets": candidate_bullets,
            "vocab": vocab, "all_text": md}
