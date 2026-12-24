"""Public-repository guard.  This repository is public; the data stays in the private Drive repository.

Fails when

1. a spreadsheet, a table or a packed file is present anywhere in the tree, whatever it is called;
2. a text carries a long list of numbers or of days, or a file written into it: that is what market data looks like;
3. market-board-facade/ holds anything but the page's own code (the board reads its numbers from Drive when it is opened);
4. a GitHub token has been written into a file;
5. an image file sits outside an assets folder (scene art belongs in assets/img/ or <room>/assets/).

On GitHub this runs after a push: it keeps the site from being published, but what was pushed is public already.  So run it
before a push:  python scripts/check_public_data.py      (another tree: add its folder)
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

TABLES = {".xlsx", ".xlsm", ".xls", ".xlsb", ".csv", ".tsv", ".ods", ".numbers", ".parquet", ".feather", ".sqlite", ".db"}
PACKED = {".gz", ".zip", ".7z", ".xz", ".bz2", ".zst"}
IMAGES = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".avif"}
SKIP = {".git", "node_modules", "site"}
BOARD, BOARD_CODE = "market-board-facade", {".html", ".css", ".js", ".mjs"}
ZIPPED = (b"PK\x03\x04", b"\x1f\x8b", b"\xd0\xcf\x11\xe0")          # how xlsx and zip, gz, and xls begin
NUMBERS = re.compile(r"(?:-?\d+(?:\.\d+)?|null)(?:\s*,\s*(?:-?\d+(?:\.\d+)?|null)){14,}")          # fifteen numbers in a row
DAY = re.compile(r"\b20\d\d-\d\d-\d\d\b")          # a hundred of these are the days of a series
INLINE = re.compile(r"data:[\w/+.-]+;base64,[A-Za-z0-9+/=]{2000,}")
TOKEN = re.compile(r"\b(?:github_pat_[A-Za-z0-9_]{30,}|gh[pousr]_[A-Za-z0-9]{30,})")


def problems(root: Path) -> list[str]:
    found = []
    for path in sorted(root.rglob("*")):
        where = path.relative_to(root)
        if not path.is_file() or SKIP & set(where.parts):
            continue
        kind = path.suffix.lower()
        with path.open("rb") as file:
            begins = file.read(4)
        if kind in TABLES | PACKED or begins.startswith(ZIPPED):
            found.append(f"{where}: a data file; those stay in the private Drive repository")
        if kind in IMAGES and "assets" not in where.parts[:-1]:
            found.append(f"{where}: an image outside an assets folder (scene images go in assets/img/ or <room>/assets/)")
        text = "" if kind in IMAGES | TABLES | PACKED | {".mp4", ".mp3", ".woff2", ".ttf", ".pfb", ".bcmap", ".wasm"} else path.read_text(encoding="utf-8", errors="ignore")
        if TOKEN.search(text):
            found.append(f"{where}: a GitHub token; take it out and revoke it under GitHub's settings")
        if where.parts[0] == BOARD and kind not in BOARD_CODE:
            found.append(f"{where}: {BOARD}/ holds only the page's code; the board reads its numbers from Drive")
        elif "vendor" not in where.parts and (NUMBERS.search(text) or INLINE.search(text) or len(DAY.findall(text)) >= 100):          # pdf.js has such lists
            found.append(f"{where}: a long list of numbers or days, or a file written into the text; market data must stay in Drive")
    if not (root / BOARD / "index.html").is_file():
        found.append(f"{BOARD}/index.html is missing")
    return found


def main() -> int:
    found = problems(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent)
    print("Public data check FAILED:\n" + "\n".join(f"  - {p}" for p in found) if found else "Public data check passed: no data in this repository.")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
