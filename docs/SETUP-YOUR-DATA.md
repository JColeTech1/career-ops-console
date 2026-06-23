# Set up your own data (the "10%")

This repo is ~90% reusable: the Console UI, the scoring model, the pipeline tooling, and the
docs. The remaining ~10% is **your** career data — and it stays out of this public repo.

There are two places "your 10%" lives:

1. **The Console** (this repo) reads a gitignored `console/data.local.js` override.
2. **The pipeline** reads structured files in the sibling private repo `../career-private/`.

You can do just #1 (personalize the visual Console) or both (run the full pipeline).

---

## 1. Personalize the Console

The Console renders demo data from [`console/data.js`](../console/data.js). **Don't edit that
file.** Instead create a `console/data.local.js` that overrides the keys you care about. It is
already gitignored, so it can never be committed here.

```js
// console/data.local.js  — your real data (gitignored)
window.CAREER_DATA = Object.assign({}, window.CAREER_DATA, {
  profile: {
    name: 'Your Name',
    title: 'Your Title',
    loc: 'Your City',
    email: 'you@example.com',
    site: 'your-link',
  },
  // Optional overrides — omit any and the demo value is kept:
  // careerStats: [...], skillGroups: [...], storyMap: {...}, resume: {...}, jobs: [...]
});
```

`index.html` loads `data.js` first, then `data.local.js` if present (a missing file is
harmless — the UI just shows demo data). The full shape to copy from is `console/data.js`.

**Recommended:** keep the canonical copy of your `data.local.js` in the private repo at
`career-private/console-data/data.local.js` and copy it in when you want to run locally:

```bash
cp ../career-private/console-data/data.local.js console/data.local.js
# then open console/index.html
```

---

## 2. Feed the pipeline (private repo)

The build tools read your real career data from `../career-private/`:

| File | What goes in it |
|---|---|
| `data/master_profile.md` | Full career history — every role, every bullet. Never trim. |
| `data/skills.yaml` | Skills, tools, certs, ATS keyword bank (with proficiency levels). |
| `data/preferences.md` | Target roles, salary, location, must-haves, hard no's. |
| `stories/<category>/*.md` | STAR/CAR behavioral stories. |
| `jobs/[company]-[role]-[YYYY-MM-DD]/jd.md` | One folder per job; paste the JD here. |

Fill `master_profile.md`, `skills.yaml`, and `preferences.md` first — they're the source of
truth. Then mirror the highlights into `console-data/data.local.js` so the Console reflects
the same facts.

---

## Golden rules

- **Never** put real names, emails, or career specifics into `console/data.js`, the README,
  or anything else in this public repo.
- Your real data lives in `career-private/` (a private repo) and in the gitignored
  `console/data.local.js`.
- Before pushing this public repo, run the PII check:
  ```bash
  grep -rIn -e "Your Real Name" -e "your.email@example.com" .
  ```
  Expect no matches.
