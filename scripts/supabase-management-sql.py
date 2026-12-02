#!/usr/bin/env python3
"""Run one read-only SQL statement against production through the Supabase
Management API and print the rows in `psql -At -F '|'` shape.

The release gate used to reach production only through psql on
db.<ref>.supabase.co, which resolves to IPv6 only; GitHub runners have no IPv6
route, so that step failed with "Network is unreachable" no matter the
credentials. The Management API is IPv4 and uses the access token, so the same
assertions can run without the database password.
"""
import json
import os
import sys
import urllib.error
import urllib.request

PROJECT_REF = os.environ.get("EXPECTED_PROJECT_REF", "").strip()
TOKEN = os.environ.get("SUPABASE_ACCESS_TOKEN", "").strip()


def fail(message: str) -> "None":
    print(message, file=sys.stderr)
    sys.exit(1)


def run_sql(sql: str):
    if not PROJECT_REF:
        fail("EXPECTED_PROJECT_REF is required for the Management API path.")
    if not TOKEN:
        fail("SUPABASE_ACCESS_TOKEN is required for the Management API path.")
    payload = json.dumps({"query": sql}).encode("utf-8")
    request = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{PROJECT_REF}/database/query",
        data=payload,
        headers={
            "Authorization": f"Bearer {TOKEN}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        body = error.read().decode("utf-8", "replace")
        fail(f"MANAGEMENT_API_ERROR: HTTP {error.code}: {body[:400]}")
    except Exception as error:  # noqa: BLE001 - surfaced verbatim to the gate log
        fail(f"MANAGEMENT_API_ERROR: {error}")


def main() -> None:
    sql = sys.argv[1] if len(sys.argv) > 1 else sys.stdin.read()
    if not sql.strip():
        fail("MANAGEMENT_API_ERROR: empty SQL statement.")
    rows = run_sql(sql)
    if isinstance(rows, dict):
        message = rows.get("message")
        if isinstance(message, str):
            fail(f"MANAGEMENT_API_ERROR: {message}")
        rows = message or []
    for row in rows or []:
        if isinstance(row, dict):
            values = ["" if value is None else str(value) for value in row.values()]
        else:
            values = ["" if value is None else str(value) for value in row]
        print("|".join(values))


if __name__ == "__main__":
    main()
