#!/usr/bin/env bash
# Saves the live database to a private folder on this computer. See docs/setup.md.
set -euo pipefail
umask 077 # only you can open the files

read -rsp 'Connection string (Supabase > Connect > Session pooler): ' url && echo
folder="${NOMU_BACKUPS:-$HOME/nomu-backups}/$(date +%Y-%m-%d-%H%M%S)"
mkdir -p "$folder"
trap 'rm -rf -- "$folder"; echo "Backup failed. Nothing was saved." >&2' ERR

# The password goes through the environment, because other programs can read command lines
if [[ $url =~ ^(postgres(ql)?://[^:/@]+):([^@]*)@(.*)$ ]]; then
  password=${BASH_REMATCH[3]}
  url="${BASH_REMATCH[1]}@${BASH_REMATCH[4]}"
  PGPASSWORD=$(printf '%b' "${password//%/\\x}") # it may contain %40 for @
  export PGPASSWORD
fi
pg_dump "$url" --schema=public --no-owner --file="$folder/data.sql"
sed -i.bak '/^CREATE SCHEMA public;$/d' "$folder/data.sql" && rm "$folder/data.sql.bak" # every new project already has it
pg_dump "$url" --data-only --table=auth.users --table=auth.identities --file="$folder/users.sql"
grep -q 'CREATE TABLE public.orders' "$folder/data.sql"

trap - ERR
echo "Saved in $folder. It holds personal details, so keep it private."
