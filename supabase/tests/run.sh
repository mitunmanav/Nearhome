#!/usr/bin/env bash
# Runs every migration and the access tests on a throwaway Postgres.
# Uses DATABASE_URL if set, otherwise starts a temporary local server.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -z "${DATABASE_URL:-}" ]]; then
  bin="$(pg_config --bindir 2>/dev/null || ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)"
  dir="$(mktemp -d)"
  as=()
  if [[ $EUID -eq 0 ]]; then chown nobody "$dir"; as=(setpriv --reuid=nobody --regid=nogroup --clear-groups); fi
  "${as[@]}" "$bin/initdb" -D "$dir/data" -U postgres -A trust >/dev/null
  "${as[@]}" "$bin/pg_ctl" -D "$dir/data" -o "-k $dir -c listen_addresses='' -c fsync=off" -w start >/dev/null
  trap '"${as[@]}" "$bin/pg_ctl" -D "$dir/data" -m immediate stop >/dev/null; rm -rf -- "${dir:?}"' EXIT
  DATABASE_URL="postgresql:///postgres?host=$dir&user=postgres"
fi

run() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -X -o /dev/null -f "$1"; }
run tests/stub.sql
for file in migrations/*.sql; do run "$file"; done
for file in tests/*.test.sql; do run "$file"; echo "ok ${file#tests/}"; done
