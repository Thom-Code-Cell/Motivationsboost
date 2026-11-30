#!/usr/bin/env bash
set -euo pipefail
umask 077

fail() { printf 'backup_check_failed=%s\n' "$1" >&2; exit 1; }
mode="${1:-}"
[[ "$mode" == --synthetic || "$mode" == --production ]] || fail mode_required
root="$(cd -- "$(dirname -- "$0")/.." && pwd -P)"
archive_dir="${MB_ARCHIVE_DIR:?}"
memory_dir="${MB_RAM_DIR:?}"
identity="${MB_AGE_IDENTITY:?}"
recipient="${MB_AGE_RECIPIENT:?}"
[[ -d "$archive_dir" && -d "$memory_dir" && -f "$identity" ]] || fail missing_private_paths
archive_dir="$(realpath -- "$archive_dir")"
memory_dir="$(realpath -- "$memory_dir")"
identity="$(realpath -- "$identity")"
[[ "$archive_dir" != "$root" && "$archive_dir" != "$root/"* && "$identity" != "$root/"* ]] || fail repository_path
for private in "$archive_dir" "$memory_dir" "$identity"; do
  [[ -O "$private" && $(stat -c %a -- "$private") =~ ^[0-7]00$ ]] || fail path_permissions
done
[[ "$recipient" =~ ^age1[0-9a-z]+$ ]] || fail invalid_age_recipient
[[ $(findmnt -n -o FSTYPE -T "$memory_dir") == tmpfs ]] || fail restore_requires_tmpfs
[[ -n "${PGHOST:-}" && -n "${PGDATABASE:-}" && -n "${PGUSER:-}" && -n "${PGPORT:-}" ]] || fail missing_source
[[ -z "${PGHOSTADDR:-}" && -z "${PGSERVICE:-}" && "$PGDATABASE" =~ ^[a-zA-Z0-9_]+$ && "$PGPORT" =~ ^[0-9]{1,5}$ ]] || fail invalid_source
if [[ "$mode" == --production ]]; then
  [[ "${MB_PRODUCTION_APPROVAL:-}" == APPROVED && "$archive_dir" == "$HOME/.local/share/motivationsboost/release-backups" ]] || fail production_authorization
  [[ "$PGHOST" == "${MB_EXPECTED_NEON_HOST:-}" && "$PGHOST" == *.neon.tech && "$PGHOST" != *-pooler* && "$PGPORT" == 5432 &&
     "$PGDATABASE" == "${MB_EXPECTED_DATABASE:-}" && "${PGSSLMODE:-}" == verify-full ]] || fail production_connection
  [[ ",$(findmnt -n -o OPTIONS -T "$memory_dir")," == *,noswap,* ]] || fail production_restore_requires_noswap
else
  [[ "$PGDATABASE" == mb_release_synthetic && "$PGHOST" == /dev/shm/mb-source.* ]] || fail synthetic_target
fi

for tool in pg_dump pg_restore psql postgres pg_ctl initdb createdb age sha256sum; do
  command -v "$tool" >/dev/null || fail "missing_$tool"
done

work="$(mktemp -d -- "$memory_dir/mb-restore.XXXXXXXX")"
partial=''
restore_started=''
snapshot_in=''
snapshot_out=''
cleanup() {
  if [[ -n "$snapshot_in" ]]; then printf 'ROLLBACK;\n\\q\n' >&"$snapshot_in" 2>/dev/null || true; fi
  if [[ -n "$restore_started" ]]; then
    pg_ctl -D "$work/data" stop -m fast -w >/dev/null 2>&1 || true
  fi
  if [[ -n "$partial" ]]; then rm -f -- "$partial"; fi
  if [[ "$work" == "$memory_dir"/mb-restore.* ]]; then rm -rf -- "$work"; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM

export PGCONNECT_TIMEOUT=10 PGTZ=UTC
server_version="$(psql -XqAt -v ON_ERROR_STOP=1 -c "SHOW server_version_num" 2>"$work/source.log")" || fail source_connection
major="$(pg_dump --version | sed -E 's/^.*\) ([0-9]+)\..*$/\1/')"
restore_major="$(postgres --version | sed -E 's/^.*\) ([0-9]+)\..*$/\1/')"
[[ "$server_version" =~ ^[0-9]{6}$ && "$major" =~ ^[0-9]+$ && "$major" == "$restore_major" &&
   "$major" -eq $((server_version / 10000)) ]] || fail postgres_major_mismatch

coproc SOURCE_SNAPSHOT { psql -XqAt -v ON_ERROR_STOP=1 2>"$work/snapshot.log"; }
exec {snapshot_in}>&"${SOURCE_SNAPSHOT[1]}"
exec {snapshot_out}<&"${SOURCE_SNAPSHOT[0]}"
printf 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\nSELECT pg_export_snapshot();\n' >&"$snapshot_in"
IFS= read -r -t 15 snapshot <&"$snapshot_out" || fail source_snapshot
[[ "$snapshot" =~ ^[[:xdigit:]]{8}-[[:xdigit:]]{8}-[0-9]+$ ]] || fail invalid_snapshot

# Hash audited rows in a common snapshot. Only the success status leaves the RAM workspace.
audit="$work/audit.sql"
cat >"$audit" <<'SQL'
SELECT format(
  $query$SELECT %L, count(*), encode(sha256(convert_to(coalesce(string_agg(
    checksum, '' ORDER BY checksum), ''), 'UTF8')), 'hex')
    FROM (SELECT encode(sha256(convert_to((to_jsonb(r) - 'request_feature')::text, 'UTF8')), 'hex') AS checksum FROM public.%I r) q$query$,
  name, name)
FROM unnest(ARRAY['user','account','payment_orders','payrexx_webhook_events','payrexx_subscriptions',
  'payrexx_subscription_periods','ai_credit_usage','ai_credit_debits','ai_free_start_credit_redemptions',
  'ai_spend_reservations','product_economic_postings']) name
ORDER BY name
\gexec
SQL
{
  printf "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\nSET TRANSACTION SNAPSHOT '%s';\n" "$snapshot"
  cat "$audit"
  printf 'ROLLBACK;\n'
} | psql -XqAt -v ON_ERROR_STOP=1 >"$work/before" 2>"$work/audit.log" || fail source_integrity_read

partial="$(mktemp -- "$archive_dir/.mb-encrypted.XXXXXXXX")"
pg_dump --format=custom --no-password --lock-wait-timeout=5000 --snapshot="$snapshot" 2>"$work/dump.log" |
  age --encrypt --recipient "$recipient" >"$partial" 2>"$work/age.log" || fail encrypted_dump
printf 'ROLLBACK;\n\\q\n' >&"$snapshot_in"
exec {snapshot_in}>&-
snapshot_in=''
checksum="$(sha256sum -- "$partial" | cut -d ' ' -f 1)"
archive="$archive_dir/mb-${mode#--}-$(date -u +%Y%m%dT%H%M%SZ)-$checksum.age"
mv -T -n -- "$partial" "$archive"
[[ ! -e "$partial" && -s "$archive" ]] || fail archive_finalization
partial=''
[[ "$(sha256sum -- "$archive" | cut -d ' ' -f 1)" == "$checksum" ]] || fail archive_hash

# A fresh Postgres process on a private Unix socket, with TCP disabled.
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGUSER PGPASSWORD PGPASSFILE PGOPTIONS PGSERVICEFILE PGSSLMODE PGCHANNELBINDING
export PGHOST="$work" PGPORT=5432 PGUSER=restore_owner PGDATABASE=mb_release_restore
initdb -D "$work/data" -U "$PGUSER" -A trust --locale=C.UTF-8 >"$work/init.log" 2>&1 || fail restore_init
restore_started=1
pg_ctl -D "$work/data" -l "$work/postgres.log" -o "-c listen_addresses='' -c unix_socket_directories='$work'" start -w >/dev/null 2>&1 || fail restore_start
createdb -T template0 "$PGDATABASE" >"$work/create.log" 2>&1 || fail restore_database
age --decrypt --identity "$identity" "$archive" 2>"$work/decrypt.log" |
  pg_restore --exit-on-error --single-transaction --no-owner --no-privileges --no-password --dbname="$PGDATABASE" 2>"$work/restore.log" ||
  fail restore_archive
psql -XqAt -v ON_ERROR_STOP=1 -f "$audit" >"$work/restored" 2>"$work/audit.log" || fail restore_integrity_read
cmp -s "$work/before" "$work/restored" || fail restored_rows_differ

migration_list=(018_free_credit_debits.sql 019_product_telemetry.sql 020_career_radar.sql)
{
  printf 'BEGIN;\n'
  for migration in "${migration_list[@]}"; do
    sed -e 's/\r$//' -e '/^BEGIN;$/d' -e '/^COMMIT;$/d' "$root/migrations/$migration"
  done
  printf '%s\n' "SELECT 1 / (CASE WHEN to_regclass('public.ai_free_start_credit_debits') IS NOT NULL AND to_regclass('public.product_telemetry_daily') IS NOT NULL AND to_regclass('public.career_radar_subscriptions') IS NOT NULL THEN 1 ELSE 0 END);" 'ROLLBACK;'
} | psql -XqAt -v ON_ERROR_STOP=1 >"$work/migrations" 2>"$work/migrations.log" || fail migration_rehearsal
psql -XqAt -v ON_ERROR_STOP=1 -f "$audit" >"$work/rolled_back" 2>"$work/audit.log" || fail rollback_integrity_read
cmp -s "$work/restored" "$work/rolled_back" || fail rollback_integrity
[[ $(psql -XqAt -v ON_ERROR_STOP=1 -c "SELECT to_regclass('public.ai_free_start_credit_debits') IS NULL AND to_regclass('public.product_telemetry_daily') IS NULL AND to_regclass('public.career_radar_subscriptions') IS NULL" 2>"$work/audit.log") == t ]] || fail rollback_schema
printf 'mode=%s\narchive_sha256=%s\npostgres_major=%s\nintegrity=pass\nmigration_rehearsal=pass\nrollback=pass\n' "$mode" "$checksum" "$major"

