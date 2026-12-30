#!/usr/bin/env bash
# Runs the database security checks against an empty PostgreSQL database.
# Uses the usual PG* environment variables (PGHOST, PGUSER, PGDATABASE, ...).
set -euo pipefail
cd "$(dirname "$0")/.."
psql -q -v ON_ERROR_STOP=1 -f tests/stub_supabase.sql
# Every script must be safe to run twice.
for round in 1 2; do
  for script in history.sql usage.sql settings.sql feedback.sql keep_alive.sql; do
    psql -q -v ON_ERROR_STOP=1 -f "$script" 2>&1 | grep -v NOTICE || true
    test "${PIPESTATUS[0]}" -eq 0
  done
done
psql -q -v ON_ERROR_STOP=1 -f tests/checks.sql
