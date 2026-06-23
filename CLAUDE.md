# CLAUDE.md — career-ops-console
# Instructions for Claude Code when working in this repo

---

## Context

This is the **build layer** of an automated, Claude-run resume pipeline.
You are Claude Code running locally. Your job is to write and execute the tools.
The AI layer is the **Claude/Anthropic API** — no local models.

The **data layer** lives at `../career-private/` — read from it, never write to it except job output folders under `../career-private/jobs/`.

---

## Sibling repo paths (adjust if structure differs)

```
../career-private/data/master_profile.md   ← full career history
../career-private/data/skills.yaml         ← skills inventory
../career-private/data/preferences.md      ← job search preferences
../career-private/stories/                 ← STAR stories for cover letters
../career-private/jobs/[folder]/jd.md      ← job description input
../career-private/jobs/[folder]/           ← write all outputs here
```

---

## Your slash commands

When the operator runs a slash command, follow these steps exactly:

### `/tailor-resume [job-folder]`
1. Read `../career-private/data/master_profile.md` (full — never summarize)
2. Read `../career-private/data/skills.yaml`
3. Read `../career-private/jobs/[job-folder]/jd.md`
4. Identify required skills, preferred skills, keywords from JD
5. Select bullets from master profile that best match — do not fabricate
6. Output: `../career-private/jobs/[job-folder]/resume_tailored.md`

### `/grade-bullets [job-folder]`
1. Read `resume_tailored.md` from the job folder
2. Apply 6-question rubric to each bullet:
   - What built/done? | Tools/stack? | Quantitative scale? | Frequency/velocity? | Direct impact? | Business value?
   - Score: 1–2 = weak | 3–4 = strong | 5–6 = excellent
3. Output: `../career-private/jobs/[job-folder]/bullet_grades.md`
   - List every bullet, its score, which questions it answers, and a suggested improvement

### `/ats-score [job-folder]`
1. Read `resume_tailored.md` + `jd.md`
2. Calculate:
   - Lexical coverage (35%): % of JD keywords present in resume
   - Requirement-weighted evidence (25%): required skills covered with evidence
   - Semantic alignment (25%): conceptual match beyond exact keywords
   - Evidence strength (15%): average bullet grade from rubric
3. Output: `../career-private/jobs/[job-folder]/ats_score.md`
   - Show every sub-score with its inputs — no black box

### `/cover-letter [job-folder]`
1. Read master_profile + JD + jd_analysis (if exists)
2. Read `../career-private/stories/` — pick 1–2 most relevant STAR stories
3. Research the company using Exa if available; otherwise use JD for signals
4. Write personalized cover letter: opening hook → value prop → story → call to action
5. Output: `../career-private/jobs/[job-folder]/cover_letter.md`

### `/evaluate-job [job-folder]`
1. Read JD + master_profile + preferences.md
2. Grade on 10 dimensions (A–F):
   - Role clarity, skill match, level fit, comp alignment, remote fit,
     growth potential, company signals, interview likelihood, culture fit, red flags
3. Output: `../career-private/jobs/[job-folder]/jd_analysis.md`

### `/generate-pdf [job-folder]`
1. Read `resume_tailored.md`
2. Render into `templates/resume.html` (single-column, Arial/Calibri, standard headers)
3. Run Playwright: HTML → PDF
4. Output: `../career-private/jobs/[job-folder]/resume_tailored.pdf`
5. Verify: parse PDF text — confirm no garbled characters, no missing sections

---

## Rules

- Never fabricate bullets or experience — only use what's in master_profile.md
- Never keyword stuff — weave naturally
- Single-column PDF only — no tables, no columns, no graphics
- Every ATS score must show its breakdown
- Do not commit anything from career-private to this repo
