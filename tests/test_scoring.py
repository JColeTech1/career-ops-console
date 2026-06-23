"""Deterministic unit tests on synthetic data (no PII, no network, no API key)."""
from career_ops import textutil, grader, scorer, jobdesc, profile, ats_harness


def test_find_terms_word_boundary():
    vocab = {"go", "python", "power bi"}
    found = textutil.find_terms("We use Python and Power BI daily.", vocab)
    assert "python" in found and "power bi" in found
    # 'go' should not match inside 'daily'/'good'
    assert "go" not in textutil.find_terms("a good day", vocab)


def test_grade_bullet_weak_vs_excellent():
    vocab = {"aws", "terraform"}
    weak = grader.grade_bullet("Managed cloud infrastructure.", vocab)
    assert weak["rating"] == "weak"
    strong = grader.grade_bullet(
        "Architected AWS infrastructure with Terraform, cutting deploy latency 40% weekly.",
        vocab)
    assert strong["rating"] in ("strong", "excellent")
    assert 1 in strong["hits"]  # must hit "what was done"


def test_grade_requires_criterion_one():
    g = grader.grade_bullet("40% improvement using AWS daily revenue", {"aws"})
    # no clear leading action verb -> still capped weak if #1 missing
    if 1 not in g["hits"]:
        assert g["rating"] == "weak"


def test_score_provisional_without_semantic(tmp_path):
    prof = {
        "vocab": {"python", "sql", "power bi"},
        "candidate_bullets": [{"text": "Built Python pipelines.", "role": "", "company": ""}],
    }
    jd = {"raw": "Need Python and SQL and Power BI.",
          "requirements": ["Strong Python and SQL"], "bullets": []}
    resume_text = "- Built Python and SQL pipelines with Power BI dashboards."
    res = scorer.score(prof, jd, resume_text, job_folder=tmp_path)
    assert res["provisional"] is True
    assert res["components"]["semantic"]["score"] is None
    assert 0 <= res["total"] <= 100


def test_score_uses_semantic_when_present(tmp_path):
    (tmp_path / "grading").mkdir()
    (tmp_path / "grading" / "semantic_result.md").write_text("OVERALL_SEMANTIC: 80\n")
    prof = {"vocab": {"python"}, "candidate_bullets": []}
    jd = {"raw": "Python role.", "requirements": ["Python"], "bullets": []}
    res = scorer.score(prof, jd, "- Built Python services.", job_folder=tmp_path)
    assert res["provisional"] is False
    assert res["components"]["semantic"]["score"] == 80


def test_jd_salary_parsing(tmp_path):
    (tmp_path / "jd.md").write_text("# Role\n\n## Comp\n$80,000 - $100,000\n")
    jd = jobdesc.load_jd(tmp_path)
    assert "$" in jd["salary"]


def test_parse_preferences():
    md = (
        "| **Seniority** | Entry-level / Junior |\n"
        "| **Target Salary** | $80,000 (flexible) |\n"
        "- $70K+ base (hard floor)\n"
        "Remote-first preferred\n"
        "## Role Keywords to Track\n```\nai engineer, data analyst\n```\n"
    )
    p = profile.parse_preferences(md)
    assert p["salary_target"] == 80000
    assert p["salary_floor"] == 70000
    assert p["remote"] is True
    assert "Entry" in p["seniority"]
    assert "ai engineer" in [k.lower() for k in p["role_keywords"]]


def test_harness_resume_tokens():
    resume = {"name": "Jane Doe", "summary": "Built pipelines.",
              "skills": "Python SQL",
              "exp": [{"role": "Engineer", "co": "Acme",
                       "bullets": ["Shipped FastAPI services."]}]}
    toks = ats_harness._resume_tokens(resume)
    assert "python" in toks and "fastapi" in toks
    # stopwords and short tokens excluded
    assert "the" not in toks
