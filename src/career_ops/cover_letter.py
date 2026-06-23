"""Draft a cover letter from a template + one STAR story.

Produces a structured draft (hook -> value -> story -> CTA). Claude refines tone/specifics
in-session. Pulls a STAR story from career-private/stories/ if any exist; otherwise uses the
top JD-relevant accomplishment bullet.
"""
from __future__ import annotations
import re
from pathlib import Path

from . import tailorer


def _first_story(private_root) -> str:
    stories_dir = Path(private_root) / "stories"
    if not stories_dir.exists():
        return ""
    for md in sorted(stories_dir.rglob("*.md")):
        if md.name.lower() == "readme.md":
            continue
        text = md.read_text(encoding="utf-8").strip()
        if text:
            # collapse to a couple of sentences
            body = re.sub(r"[#*`>]", "", text).replace("\n", " ")
            sents = re.split(r"(?<=[.!?])\s+", body)
            return " ".join(sents[:3]).strip()
    return ""


def generate(profile: dict, jd: dict, private_root) -> str:
    company = jd.get("company") or "your team"
    title = jd.get("title") or "the role"
    name = profile["basics"].get("name", "")

    story = _first_story(private_root)
    if not story:
        ranked = sorted(tailorer.rank_bullets(profile, jd), key=lambda x: -x[0])
        story = ranked[0][1]["text"] if ranked else ""

    summary = tailorer._summary(profile)

    paras = [
        f"Dear {company} hiring team,",
        f"I'm applying for {title}. {summary}",
        f"A relevant example: {story}" if story else
        "I'd bring the same focus on measurable, customer-first impact to your team.",
        f"I'd welcome the chance to talk about how I can contribute at {company}. "
        "Thank you for your time.",
        name,
    ]
    body = "\n\n".join(p for p in paras if p.strip())
    return body + "\n"
