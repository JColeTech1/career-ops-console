"""Tiny text utilities: tokenization and vocabulary-phrase matching.

Deterministic and dependency-free so every score is reproducible and inspectable.
"""
from __future__ import annotations
import re

# Small stopword set — enough to keep token-overlap signals meaningful.
STOP = set(
    """a an the and or of to in for with on at by from as is are be was were been being
    this that these those it its their our your you we they he she them his her my me i
    will would can could should may might must do does did done have has had not no nor
    but if then than so such into over under out up down off about across per via using
    use used also more most other some any all each both very who whom which what when
    where why how within without between among during after before above below near
    role team work working build built""".split()
)

_WORD = re.compile(r"[A-Za-z0-9][A-Za-z0-9+#./\-]*")


def tokens(text: str) -> list[str]:
    """Lowercased word-ish tokens (keeps tech punctuation like c++, ci/cd, node.js)."""
    return [w.lower() for w in _WORD.findall(text or "")]


def find_terms(text: str, vocab) -> set[str]:
    """Return the subset of `vocab` (phrases) that appear in `text`, case-insensitive,
    with word-ish boundaries so 'r' or 'go' don't match inside other words."""
    low = " " + re.sub(r"\s+", " ", (text or "").lower()) + " "
    found: set[str] = set()
    for term in vocab:
        t = str(term).lower().strip()
        if not t:
            continue
        pat = r"(?<![a-z0-9+#./\-])" + re.escape(t) + r"(?![a-z0-9+#./\-])"
        if re.search(pat, low):
            found.add(term)
    return found
