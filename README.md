# career-ops-console

An AI-assisted, Claude-run job-application system — the **public** repo.

This repo holds the shareable layer: the **Career-Ops Console** (a visual, clickable
walkthrough of the whole system) plus the build/pipeline tooling and docs. It ships
with **demo data only** — zero personal information. Bring your own data with a private
override (see [docs/SETUP-YOUR-DATA.md](docs/SETUP-YOUR-DATA.md)).

Powered by the **Claude (Anthropic) API**. Claude Code runs the tools locally; Claude in
Cowork orchestrates the live workflow (job boards, Gmail, Calendar, Notion, Exa).

**Live demo:** https://jcoletech1.github.io/career-ops-console/

> **Privacy by design:** this public repo ships **demo data only** — no real names, emails,
> or applications. The real career data lives in a separate **private** repo and is supplied
> at runtime via a gitignored `console/data.local.js`. Nothing personal is ever committed here.

---

## Quick look — the Console

Open [console/index.html](console/index.html) in a browser. Eight screens, all clickable:

| Screen | What it shows |
|---|---|
| Pipeline | Kanban of scanned → scored → tailored → applied jobs, each with a match score |
| Job score sheet | 0–100 match, weighted-signal breakdown, A–F evaluation, gap mitigation |
| Career DB | Profile, skills inventory, STAR/CAR stories |
| Bullet rubric | Six-criteria grader with weak/strong/excellent + rewrites |
| Outreach | Referral paths, contacts, message composer, follow-up cadence |
| Generate | Resume / cover-letter preview + ATS-safe parser harness |
| Tracker | Dashboard + spreadsheet views of every application |
| Settings | Inboxes, Claude API cost control, job sources |

It's a faithful visualization of the design — demo data, no backend required.
Full walkthrough: [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md).

---

## What the build layer does

Takes a job description + a candidate master profile and produces:
- ATS-scored tailored resume (target: 80+)
- Bullet-graded analysis (weak / strong / excellent per bullet)
- Personalized cover letter
- Single-column ATS-safe PDF (Playwright)
- 10-dimension job fit evaluation (A–F grade)

---

## Repo layout

```
career-ops-console/           ← this repo (PUBLIC, Claude Code runs here)
    ├── console/              ← the Career-Ops Console UI (demo data)
    │   ├── index.html
    │   ├── app.js
    │   ├── styles.css
    │   ├── data.js           ← demo data (committed, no PII)
    │   └── data.local.js     ← optional real-data override (GITIGNORED)
    ├── docs/
    │   ├── HOW-IT-WORKS.md
    │   ├── SETUP-YOUR-DATA.md
    │   └── resume_linkedin_2026_guide.html
    ├── src/career_ops/       ← the pipeline: profile, scorer, grader, tailorer,
    │                            evaluator, cover_letter, pdf_gen, grading, cli
    ├── templates/resume.html ← single-column ATS-safe resume template
    ├── tests/                ← deterministic unit tests (synthetic, no PII)
    ├── pyproject.toml  requirements.txt  .env.example

career-private/               ← sibling repo (PRIVATE, never publish)
    ├── data/master_profile.md  skills.yaml  preferences.md
    ├── console-data/data.local.js   ← your real Console data (the "10%")
    ├── stories/   jobs/[company]-[role]-[date]/
```

> The slash commands live at the **workspace parent** in `.claude/commands/` (shared across
> both repos); each one runs `python -m career_ops.cli <cmd> career-private/jobs/<folder>`.

---

## Claude Code slash commands

| Command | What it does |
|---|---|
| `/tailor-resume [job-folder]` | Reads master_profile + JD → selects relevant bullets → tailored resume |
| `/grade-bullets [job-folder]` | Runs the 6-question rubric on every bullet → flags weak ones |
| `/ats-score [job-folder]` | Scores resume vs JD (0–100) with full formula breakdown |
| `/cover-letter [job-folder]` | Pulls STAR stories + personalizes the cover letter |
| `/evaluate-job [job-folder]` | 10-dimension A–F evaluation of role fit |
| `/generate-pdf [job-folder]` | Playwright HTML→PDF, single-column, ATS-safe |

---

## ATS scoring formula

```
Score = (35% × lexical_coverage)
      + (25% × requirement_weighted_evidence)
      + (25% × semantic_alignment)
      + (15% × evidence_strength)
```

Target: **80+** before any submission. Every score shows its breakdown — no black box.

## Bullet grading rubric (6 questions)

1. What did you build / do?  2. What tools / stack?  3. What quantitative scale?
4. How fast / how often?  5. What direct impact?  6. What business value?

**1–2 = weak | 3–4 = strong | 5–6 = excellent**

---

## Constraints

- ❌ No Canva/Figma — image exports break ATS
- ❌ No keyword stuffing — modern ATS penalizes it
- ❌ **No local LLMs (no Ollama) — the AI layer is the Claude/Anthropic API only**
- ✅ Single-column PDF always (Workday-safe, 39% Fortune 500)
- ✅ All scores show breakdown — no fake percentages
- ✅ Private data stays in `career-private/` — this repo has zero PII

> **Note on the source PDFs:** the original research/spec PDFs (archived outside both
> repos) assume a *local-first* build with self-hosted models (Ollama / llama3.2 / Gemma).
> That approach is superseded — there is **no local-AI solution**; all inference is via the
> Claude API.

---

## Setup

```bash
# from the workspace parent (the folder containing both repos)
python -m venv .venv && . .venv/Scripts/activate   # Windows; use bin/activate on macOS/Linux
pip install -e career-ops-console                   # installs the career_ops package
playwright install chromium                         # only needed for generate-pdf
claude                                              # start Claude Code from the parent
```

Then run the slash commands (or the CLI directly) against a job folder:

```bash
python -m career_ops.cli init-job     career-private/jobs/acme-ai-engineer-2026-06-23
python -m career_ops.cli tailor-resume career-private/jobs/acme-ai-engineer-2026-06-23
python -m career_ops.cli ats-score     career-private/jobs/acme-ai-engineer-2026-06-23
# semantic 25% prints as "pending" → paste grading/semantic_request.md into Cowork,
# save the reply as grading/semantic_result.md, then re-run ats-score.
python -m career_ops.cli generate-pdf  career-private/jobs/acme-ai-engineer-2026-06-23
python -m career_ops.cli export-console            # build the Console's real-data view
```

**No `ANTHROPIC_API_KEY` is required:** deterministic Python does the scoring, Claude Code
refines wording in-session, and Cowork grades the semantic component.

---

## License

MIT — see [LICENSE](LICENSE).
