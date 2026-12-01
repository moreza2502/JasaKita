#!/usr/bin/env bash
# Menguji SQL JasaKita di PostgreSQL LOKAL (bukan Supabase) dengan stub auth/storage.
# Pakai: PGUSER=postgres bash supabase/tests/run-local.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=${JK_TEST_DB:-jk_security_test}
run() { psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$1" > /dev/null 2>&1 || psql -v ON_ERROR_STOP=1 -d "$DB" -f "$1"; }
tests() { psql -qAt -v ON_ERROR_STOP=1 -d "$DB" -f tests/security-v3.test.sql | grep -E '^(PASS|FAIL)' | tee /tmp/jk_sec.txt | grep '^FAIL' || true; echo "   $(grep -c '^PASS' /tmp/jk_sec.txt) PASS, $(grep -c '^FAIL' /tmp/jk_sec.txt) FAIL"; ! grep -q '^FAIL' /tmp/jk_sec.txt; }
psql -q -c "drop database if exists $DB" -c "create database $DB" > /dev/null
run tests/supabase-stub.sql
echo "A) instalasi baru: schema.sql";                   run schema.sql;     tests
echo "B) update-v3.sql dijalankan 2x (idempoten)";       run update-v3.sql; run update-v3.sql; tests
echo "C) fix-grants.sql dijalankan ulang setelah v3";    run fix-grants.sql; tests
echo "Semua skenario lulus."
