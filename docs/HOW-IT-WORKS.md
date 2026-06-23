# How it works

Career-Ops is an AI-assisted job-application system that treats the job search like an
ops pipeline: ingest roles, score fit, tailor materials, run outreach, track everything —
with every number inspectable. All AI runs on the **Claude (Anthropic) API**. There is **no
local model** anywhere in the system.

## Three layers

| Layer | Where | Role |
|---|---|---|
| **Orchestration** | Claude in Cowork (connectors) | Search jobs (Indeed/Dice/ZipRecruiter), research companies (Exa), draft emails (Gmail), schedule (Calendar), log to the Notion dashboard |
| **Build** | Claude Code (local) | Run the pipeline tools: scoring, tailoring, bullet grading, PDF generation |
| **Data** | `career-private/` (private repo) | Master profile, skills, preferences, STAR stories, per-job folders — the source of truth |

The **Console** in this repo is the *visualization* of all three layers — a clickable
walkthrough you can share. It runs on demo data and needs no backend.

## The Console — eight screens

1. **Pipeline** — jobs across `scanned → scored → tailored → applied`, each card showing a
   match score, verdict (apply/stretch/skip), ATS source, and ghost-likelihood flag.
2. **Job score sheet** — the headline 0–100 match, its weighted-signal breakdown, an A–F
   six-block evaluation, matched master bullets (by cosine relevance), gap mitigation, and a
   reasoning trace.
3. **Career DB** — profile, a leveled skills inventory, and STAR/CAR stories by category.
4. **Bullet rubric** — the six-criteria grader, the master-DB distribution, and graded
   bullets with suggested rewrites.
5. **Outreach** — target list, researched contacts, 2nd-degree referral paths, a message
   composer with templates, and a follow-up cadence.
6. **Generate** — a resume / cover-letter preview rendered ATS-safe, plus a 5-check parser
   harness and Workday/Greenhouse compatibility.
7. **Tracker** — the same application data in a dashboard view and a spreadsheet view.
8. **Settings** — Gmail inboxes, **Claude API cost control**, and job sources.

## The scoring model

**Match score (0–100)** — a conservative, inspectable composite:

```
35%  required-skill coverage   (verbatim skills/titles/tools in the master DB)
25%  requirement evidence      (responsibilities/qualifications with a matching bullet)
25%  semantic responsibility   (bi-encoder retrieve + cross-encoder rerank, bullets vs JD)
15%  evidence strength         (quantified impact, seniority fit, recency)
```

**Bullet rubric (6 criteria)** — what was done · tools · quantifiers · speed/frequency ·
direct impact · business value. **1–2 = weak, 3–4 = strong, 5–6 = excellent.** A bullet must
hit “what was done” to pass at all.

**ATS harness (5 checks)** — text extraction, section recovery, field extraction, layout
risk, and a round-trip rendered-vs-parsed compare. No fake “98% ATS” number — explicit
pass/flag on whether the core fields are recoverable.

## Why no local AI

The original research/spec PDFs (archived outside both repos) assumed a *local-first* build
on self-hosted models (Ollama / llama3.2 / Gemma). That has been dropped. Everything that
needs a model — grading, semantic judgment, tailoring, cover letters — calls the **Claude
API**. This keeps the system simple to run (no GPU/host to manage) and uses a more capable
model; data still lives locally in `career-private/`, and only the inference calls go out.

## Demo vs. your data

The Console ships with demo data in [`console/data.js`](../console/data.js). To run it with
your own profile, drop in a gitignored `console/data.local.js` override — see
[SETUP-YOUR-DATA.md](SETUP-YOUR-DATA.md).
