#!/usr/bin/env python3
"""Assert the source-verified Quran tafsir corpus is complete in production.

Runs through the IPv4 Management API for the same reason as the migration check: the
release no longer holds a working database password.
"""
import os
import subprocess
import sys

EXPECTED = int(os.environ.get("TAFSIR_EXPECTED_COUNT", "6236"))


def main() -> int:
    result = subprocess.run(
        [
            sys.executable,
            "scripts/supabase-management-sql.py",
            "SELECT count(*) FROM quran_tafsir",
        ],
        check=True,
        capture_output=True,
        text=True,
    )
    raw = result.stdout.strip().splitlines()[-1].strip() if result.stdout.strip() else ""
    try:
        count = int(raw)
    except ValueError:
        print(f"::error title=Unreadable tafsir count::Expected an integer row count, got {raw!r}.", file=sys.stderr)
        return 1
    if count != EXPECTED:
        print(
            f"::error title=Quran tafsir corpus incomplete::Production holds {count} tafsir rows; the source-verified corpus is {EXPECTED}.",
            file=sys.stderr,
        )
        return 1
    print(f"PASS: production holds all {EXPECTED} source-verified Quran tafsir rows.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
