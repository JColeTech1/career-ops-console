"""Lightweight run tracker (stdlib sqlite3).

Each ats-score run is appended to `career-private/career.db` (gitignored) so you have a
durable, queryable history of scores. `tracker-report` prints the table. This is the local
system of record; a Notion dashboard can sync from it later.
"""
from __future__ import annotations
import sqlite3
from datetime import datetime
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS runs (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    job_folder   TEXT,
    company      TEXT,
    title        TEXT,
    total        INTEGER,
    provisional  INTEGER,
    lexical      INTEGER,
    requirement  INTEGER,
    semantic     INTEGER,
    evidence     INTEGER,
    created_at   TEXT
);
"""


def db_path(private_root) -> Path:
    return Path(private_root) / "career.db"


def _connect(private_root):
    con = sqlite3.connect(db_path(private_root))
    con.execute(SCHEMA)
    return con


def record(private_root, job_folder, payload: dict) -> None:
    c = payload.get("components", {})

    def s(k):
        v = c.get(k, {}).get("score")
        return v if isinstance(v, int) else None

    con = _connect(private_root)
    with con:
        con.execute(
            "INSERT INTO runs (job_folder, company, title, total, provisional, "
            "lexical, requirement, semantic, evidence, created_at) "
            "VALUES (?,?,?,?,?,?,?,?,?,?)",
            (str(job_folder), payload.get("company", ""), payload.get("title", ""),
             payload.get("total"), 1 if payload.get("provisional") else 0,
             s("lexical"), s("requirement_evidence"), s("semantic"), s("evidence_strength"),
             datetime.now().isoformat(timespec="seconds")),
        )
    con.close()


def report(private_root) -> list[dict]:
    p = db_path(private_root)
    if not p.exists():
        return []
    con = sqlite3.connect(p)
    con.row_factory = sqlite3.Row
    rows = [dict(r) for r in con.execute(
        "SELECT company, title, total, provisional, semantic, created_at "
        "FROM runs ORDER BY id DESC")]
    con.close()
    return rows
