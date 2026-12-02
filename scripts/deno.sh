#!/bin/sh
set -eu

if command -v deno >/dev/null 2>&1; then
  exec deno "$@"
fi

repository_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
if [ -x "$repository_root/.tools/deno/bin/deno" ]; then
  exec "$repository_root/.tools/deno/bin/deno" "$@"
fi

if [ -x "$HOME/.deno/bin/deno" ]; then
  exec "$HOME/.deno/bin/deno" "$@"
fi

echo "Deno is required. Install it from https://docs.deno.com/runtime/getting_started/installation/." >&2
exit 1
