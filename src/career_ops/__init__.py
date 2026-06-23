"""career_ops — deterministic, inspectable resume-tailoring + ATS-scoring pipeline.

The AI layer is Claude (Cowork for semantic grading, Claude Code in-session for wording
refinement). This package contains only the reproducible, no-API-key machinery: parsing,
keyword/lexical scoring, the bullet rubric, relevance ranking, PDF rendering, and the
Cowork grading handoff.
"""

__version__ = "0.1.0"
