#!/bin/sh
# Usage: run-in-docker.sh [extra playwright args, e.g. --update-snapshots]
set -eu

repo_root="$(cd "$(dirname "$0")/../../.." && pwd)"
image="timeleft-visual"
screenshots="$repo_root/apps/mobile/visual/__screenshots__"
results="$repo_root/apps/mobile/test-results"

mkdir -p "$screenshots" "$results"
docker build --platform linux/amd64 -f "$repo_root/apps/mobile/visual/Dockerfile" -t "$image" "$repo_root"
docker run --rm --platform linux/amd64 --ipc=host \
  -v "$screenshots:/repo/apps/mobile/visual/__screenshots__" \
  -v "$results:/repo/apps/mobile/test-results" \
  "$image" "$@"
