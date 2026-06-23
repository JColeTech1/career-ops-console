"""Render a tailored resume to an ATS-safe single-column PDF (Playwright) and verify it.

Heavy imports (playwright, pypdf) are local so the rest of the CLI runs without them.
The round-trip check (re-extract text from the PDF) is the seed of the ATS harness.
"""
from __future__ import annotations
import html
from pathlib import Path


def _esc(s: str) -> str:
    return html.escape(str(s or ""))


def _experience_html(resume: dict) -> str:
    blocks = []
    for e in resume.get("exp", []):
        head = f"{_esc(e.get('role'))} · {_esc(e.get('co'))}".rstrip(" ·")
        dates = _esc(e.get("dates", ""))
        items = "".join(f"<li>{_esc(b)}</li>" for b in e.get("bullets", []))
        blocks.append(
            f'<div class="role"><span>{head}</span>'
            f'<span class="dates">{dates}</span></div><ul>{items}</ul>'
        )
    return "\n".join(blocks)


def render_html(resume: dict, template_path) -> str:
    tpl = Path(template_path).read_text(encoding="utf-8")
    return (tpl
            .replace("{{NAME}}", _esc(resume.get("name")))
            .replace("{{CONTACT}}", _esc(resume.get("contact")))
            .replace("{{SUMMARY}}", _esc(resume.get("summary")))
            .replace("{{EXPERIENCE}}", _experience_html(resume))
            .replace("{{SKILLS}}", _esc(resume.get("skills"))))


def generate_pdf(resume: dict, template_path, out_pdf) -> dict:
    """Render HTML -> PDF via Playwright, then re-parse the PDF text to verify the name and
    section headers survived. Returns a verification report."""
    out_pdf = Path(out_pdf)
    out_pdf.parent.mkdir(parents=True, exist_ok=True)
    htmltext = render_html(resume, template_path)

    try:
        from playwright.sync_api import sync_playwright
    except ImportError as e:  # pragma: no cover
        raise RuntimeError(
            "Playwright not installed. Run: pip install playwright && playwright install chromium"
        ) from e

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        page.set_content(htmltext, wait_until="load")
        page.pdf(path=str(out_pdf), format="Letter",
                 margin={"top": "0", "bottom": "0", "left": "0", "right": "0"},
                 print_background=True)
        browser.close()

    return verify_pdf(out_pdf, resume)


def verify_pdf(pdf_path, resume: dict) -> dict:
    """Re-extract text and confirm key fields are recoverable (round-trip ATS check)."""
    try:
        from pypdf import PdfReader
    except ImportError as e:  # pragma: no cover
        raise RuntimeError("pypdf not installed. Run: pip install pypdf") from e

    reader = PdfReader(str(pdf_path))
    text = "\n".join((pg.extract_text() or "") for pg in reader.pages)
    low = text.lower()
    checks = {
        "name_recovered": resume.get("name", "").split()[0].lower() in low if resume.get("name") else False,
        "summary_section": "summary" in low,
        "experience_section": "experience" in low,
        "skills_section": "skills" in low,
        "nonempty": len(text.strip()) > 80,
    }
    return {"pdf": str(pdf_path), "pages": len(reader.pages),
            "checks": checks, "passed": all(checks.values())}
