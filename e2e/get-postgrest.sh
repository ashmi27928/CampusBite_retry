#!/bin/sh
# Downloads the API server the browser tests use (Linux, x86-64) and checks that it is the exact file we expect.
set -e
cd "$(dirname "$0")"
mkdir -p out
curl -fsSL -o out/postgrest.tar.xz https://github.com/PostgREST/postgrest/releases/download/v18.0/postgrest-v18.0-linux-static-x86-64.tar.xz
echo "28729c0247706677e65ceeeea73f39601eddcd86006721593c888dc031e93776  out/postgrest.tar.xz" | sha256sum -c -
tar -xf out/postgrest.tar.xz -C out postgrest
