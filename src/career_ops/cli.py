"""career_ops command line — run from the workspace parent.

    python -m career_ops.cli <command> <job-folder>

Commands: init-job · tailor-resume · grade-bullets · ats-score · prepare-grading ·
evaluate-job · cover-letter · generate-pdf · export-console

Deterministic steps run with no API key. Semantic scoring is graded in Cowork via the
grading folder; Claude Code refines wording in-session after these produce drafts.
"""
from __future__ import annotations
import argparse
import json
import sys
from pathlib import Path

from . import profile as profile_mod
from . import jobdesc, tailorer, scorer, grader, grading, evaluator, cover_letter

TEMPLATE = Path(__file__).resolve().parents[2] / "templates" / "resume.html"

JD_TEMPLATE = """# <Role title>

**Company:** <Company>

## Responsibilities
- ...

## Requirements
- ...
"""


def _resolve(job_folder: str):
    jf = Path(job_folder).resolve()
    root = profile_mod.find_private_root(jf)
    return jf, root


def _load(job_folder):
    jf, root = _resolve(job_folder)
    prof = profile_mod.load_profile(root)
    jd = jobdesc.load_jd(jf)
    return jf, root, prof, jd


def _ensure_resume(jf, prof, jd) -> dict:
    """Return the tailored resume dict, creating resume_tailored.{md,json} if missing."""
    rj = jf / "resume_tailored.json"
    if rj.exists():
        return json.loads(rj.read_text(encoding="utf-8"))
    resume = tailorer.tailor(prof, jd)
    _write_resume(jf, resume)
    return resume


def _write_resume(jf, resume):
    (jf / "resume_tailored.json").write_text(
        json.dumps(resume, indent=2, ensure_ascii=False), encoding="utf-8")
    (jf / "resume_tailored.md").write_text(tailorer.to_markdown(resume), encoding="utf-8")


# ---------- commands ----------

def cmd_init_job(args):
    jf = Path(args.job_folder).resolve()
    jf.mkdir(parents=True, exist_ok=True)
    jd = jf / "jd.md"
    if not jd.exists():
        jd.write_text(JD_TEMPLATE, encoding="utf-8")
    (jf / "grading").mkdir(exist_ok=True)
    print(f"Initialized job folder: {jf}\n  - paste the job description into jd.md")


def cmd_tailor(args):
    jf, root, prof, jd = _load(args.job_folder)
    resume = tailorer.tailor(prof, jd)
    _write_resume(jf, resume)
    n = sum(len(e["bullets"]) for e in resume["exp"])
    print(f"Tailored resume → {jf/'resume_tailored.md'}")
    print(f"  {len(resume['exp'])} roles, {n} bullets selected. "
          f"Next: Claude refines wording in-session.")


def cmd_grade(args):
    jf, root, prof, jd = _load(args.job_folder)
    md = jf / "resume_tailored.md"
    if md.exists():
        bullets = [l.strip() for l in md.read_text(encoding="utf-8").splitlines()
                   if l.strip().startswith(("-", "*", "•"))]
    else:
        bullets = [cb["text"] for cb in prof["candidate_bullets"]]
    g = grader.grade_resume(bullets, prof["vocab"])
    lines = [f"# Bullet grades — {jd.get('title') or 'role'}", "",
             f"Distribution: {g['distribution']}", ""]
    for b in g["bullets"]:
        lines.append(f"- **[{b['rating']}]** {b['text']}")
        if b["missing"]:
            lines.append(f"  - missing: {', '.join(b['missing'])}")
    (jf / "bullet_grades.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Graded {len(g['bullets'])} bullets → {jf/'bullet_grades.md'}  {g['distribution']}")


def cmd_prepare_grading(args):
    jf, root, prof, jd = _load(args.job_folder)
    ranked = sorted(tailorer.rank_bullets(prof, jd), key=lambda x: -x[0])
    p = grading.write_request(jf, jd, [cb for _, cb in ranked])
    print(f"Wrote semantic grading request → {p}\n"
          f"  Paste it into Cowork, then save the reply as {grading.result_path(jf)}")


def cmd_ats_score(args):
    jf, root, prof, jd = _load(args.job_folder)
    resume = _ensure_resume(jf, prof, jd)
    resume_text = (jf / "resume_tailored.md").read_text(encoding="utf-8")
    result = scorer.score(prof, jd, resume_text, job_folder=jf)

    # persist structured + markdown
    payload = {"total": result["total"], "provisional": result["provisional"],
               "letter": result["letter"], "components": result["components"],
               "title": jd.get("title", ""), "company": jd.get("company", ""),
               "salary": jd.get("salary", "")}
    (jf / "ats_score.json").write_text(json.dumps(payload, indent=2, ensure_ascii=False),
                                       encoding="utf-8")
    (jf / "ats_score.md").write_text(scorer.to_markdown(result, jd), encoding="utf-8")

    from . import tracker
    tracker.record(root, jf, payload)

    if result["provisional"]:
        ranked = sorted(tailorer.rank_bullets(prof, jd), key=lambda x: -x[0])
        grading.write_request(jf, jd, [cb for _, cb in ranked])

    tag = " (provisional — semantic pending)" if result["provisional"] else ""
    print(f"ATS score: {result['total']}/100 {result['letter']}{tag}")
    c = result["components"]
    print(f"  lexical {c['lexical']['score']} · req {c['requirement_evidence']['score']} · "
          f"semantic {c['semantic']['score'] if c['semantic']['score'] is not None else 'pending'} · "
          f"evidence {c['evidence_strength']['score']}")
    if result["provisional"]:
        print(f"  → grade {grading.request_path(jf)} in Cowork, drop reply in "
              f"{grading.result_path(jf).name}, re-run.")


def cmd_evaluate(args):
    jf, root, prof, jd = _load(args.job_folder)
    resume = _ensure_resume(jf, prof, jd)
    resume_text = (jf / "resume_tailored.md").read_text(encoding="utf-8")
    result = scorer.score(prof, jd, resume_text, job_folder=jf)
    ev = evaluator.evaluate(prof, jd, result)
    (jf / "jd_analysis.md").write_text(evaluator.to_markdown(ev, jd), encoding="utf-8")
    print(f"Job evaluation: {ev['grade']} ({ev['overall']}/100) → {jf/'jd_analysis.md'}")


def cmd_cover(args):
    jf, root, prof, jd = _load(args.job_folder)
    body = cover_letter.generate(prof, jd, root)
    (jf / "cover_letter.md").write_text(body, encoding="utf-8")
    print(f"Cover letter draft → {jf/'cover_letter.md'}  (Claude refines tone in-session)")


def cmd_pdf(args):
    jf, root, prof, jd = _load(args.job_folder)
    resume = _ensure_resume(jf, prof, jd)
    from . import pdf_gen, ats_harness
    pdf_path = jf / "resume_tailored.pdf"
    pdf_gen.generate_pdf(resume, TEMPLATE, pdf_path)
    report = ats_harness.run(pdf_path, resume)
    (jf / "ats_harness.md").write_text(ats_harness.to_markdown(report), encoding="utf-8")
    print(f"PDF → {pdf_path}  ({report['pages']}p)  harness: "
          f"{'PASS' if report['passed'] else 'NEEDS WORK'}")
    for c in report["checks"]:
        print(f"    {'✓' if c['passed'] else '✗'} {c['check']} — {c['detail']}")


def cmd_ats_check(args):
    jf, root, prof, jd = _load(args.job_folder)
    resume = _ensure_resume(jf, prof, jd)
    pdf_path = jf / "resume_tailored.pdf"
    if not pdf_path.exists():
        print(f"error: {pdf_path} not found — run generate-pdf first", file=sys.stderr)
        return
    from . import ats_harness
    report = ats_harness.run(pdf_path, resume)
    (jf / "ats_harness.md").write_text(ats_harness.to_markdown(report), encoding="utf-8")
    print(f"ATS harness: {'PASS' if report['passed'] else 'NEEDS WORK'} → {jf/'ats_harness.md'}")
    for c in report["checks"]:
        print(f"    {'✓' if c['passed'] else '✗'} {c['check']} — {c['detail']}")


def cmd_tracker_report(args):
    from . import tracker
    root = (Path(args.private).resolve() if args.private
            else profile_mod.find_private_root(Path.cwd()))
    rows = tracker.report(root)
    if not rows:
        print("No runs recorded yet. Run ats-score on a job first.")
        return
    print(f"{'Company':<22}{'Total':>6}  {'Sem':>4}  {'Prov':>4}  {'When':<19}  Title")
    for r in rows:
        sem = r["semantic"] if r["semantic"] is not None else "—"
        prov = "yes" if r["provisional"] else "no"
        print(f"{(r['company'] or '')[:21]:<22}{r['total']:>6}  {str(sem):>4}  "
              f"{prov:>4}  {r['created_at']:<19}  {(r['title'] or '')[:40]}")


def cmd_export(args):
    from . import export_console
    root = (Path(args.private).resolve() if args.private
            else profile_mod.find_private_root(Path.cwd()))
    out = export_console.export(root, force=args.force)
    print(f"Console data → {out}")
    if not args.force:
        print("  (safe mode — did not touch a curated data.local.js; pass --force to write it)")
    print("  Copy into career-ops-console/console/data.local.js to view real data locally.")


def main(argv=None):
    # Windows consoles default to cp1252; force UTF-8 so status output never crashes.
    for _s in (sys.stdout, sys.stderr):
        try:
            _s.reconfigure(encoding="utf-8")
        except Exception:
            pass

    p = argparse.ArgumentParser(prog="career-ops", description=__doc__)
    sub = p.add_subparsers(dest="cmd", required=True)

    def job_cmd(name, fn, help_):
        sp = sub.add_parser(name, help=help_)
        sp.add_argument("job_folder")
        sp.set_defaults(func=fn)
        return sp

    job_cmd("init-job", cmd_init_job, "scaffold a job folder")
    job_cmd("tailor-resume", cmd_tailor, "rank+select bullets into a tailored resume")
    job_cmd("grade-bullets", cmd_grade, "6-question rubric on resume bullets")
    job_cmd("ats-score", cmd_ats_score, "0-100 match score with breakdown")
    job_cmd("prepare-grading", cmd_prepare_grading, "write the Cowork semantic request")
    job_cmd("evaluate-job", cmd_evaluate, "10-dimension A-F evaluation")
    job_cmd("cover-letter", cmd_cover, "draft a cover letter")
    job_cmd("generate-pdf", cmd_pdf, "render an ATS-safe PDF + run the harness")
    job_cmd("ats-check", cmd_ats_check, "run the 5-check ATS harness on an existing PDF")

    ep = sub.add_parser("export-console", help="build the Console data override from job runs")
    ep.add_argument("--private", default=None, help="path to career-private root")
    ep.add_argument("--force", action="store_true",
                    help="write data.local.js directly (default writes data.generated.js)")
    ep.set_defaults(func=cmd_export)

    tp = sub.add_parser("tracker-report", help="print the recorded ats-score history")
    tp.add_argument("--private", default=None, help="path to career-private root")
    tp.set_defaults(func=cmd_tracker_report)

    args = p.parse_args(argv)
    try:
        args.func(args)
    except FileNotFoundError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
