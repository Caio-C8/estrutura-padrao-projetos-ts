#!/usr/bin/env bash
set -euo pipefail

case "${1:-}" in
  HEAD|--all) scope="$1" ;;
  *) echo 'Usage: scan-secrets.sh HEAD|--all' >&2; exit 2 ;;
esac

# Linux x64 release (GitHub-hosted ubuntu-latest runner).
version=8.30.1
archive="$RUNNER_TEMP/gitleaks.tar.gz"
curl --fail --silent --show-error --location --retry 3 \
  "https://github.com/gitleaks/gitleaks/releases/download/v${version}/gitleaks_${version}_linux_x64.tar.gz" \
  --output "$archive"
echo "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb  $archive" | sha256sum --check
tar -xzf "$archive" -C "$RUNNER_TEMP" gitleaks

"$RUNNER_TEMP/gitleaks" git --redact=100 --no-banner --no-color --verbose \
  --ignore-gitleaks-allow --log-opts="$scope --full-history --diff-merges=first-parent" .
