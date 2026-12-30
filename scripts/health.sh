#!/usr/bin/env bash
# Opens the live site the way a phone does, then reads the outlets with the settings the site was built with.
set -euo pipefail
site="$1"
get() { curl -fsSL --retry 3 --retry-all-errors --max-time 20 "$@"; }

script=$(get "$site/" | grep -oE '/assets/index-[A-Za-z0-9_-]+\.js' | head -1) || { echo "The home page has no app in it"; exit 1; }
code=$(get "$site$script")
api=$(grep -oE 'https://[a-z0-9]{20}\.supabase\.co' <<<"$code" | sort -u | head -1) || { echo "The site was built without VITE_SUPABASE_URL"; exit 1; }
# The public key, which every visitor's browser gets too
key=$(grep -oE 'eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|sb_publishable_[A-Za-z0-9_-]+' <<<"$code" | sort -u | head -1) || { echo "The site was built without VITE_SUPABASE_ANON_KEY"; exit 1; }
get "$api/rest/v1/outlets?select=id&limit=1" -H "apikey: $key" | grep -q '^\[' || { echo "The database did not answer"; exit 1; }
get "$site/docs/" >/dev/null
echo "The site, docs and database all answer"
