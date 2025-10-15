#!/usr/bin/env bash

if [ -z "${BASH_VERSION:-}" ]; then
  exec bash "$0" "$@"
fi

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

usage() {
  cat <<'EOF'
Usage: ./deploy.sh [options]

Options:
  -m "<message>"  Custom commit message template (same as npm run release:patch)
  -h, --help      Show this help message and exit

All other flags are forwarded to npm run release:patch.
EOF
}

if [[ $# -gt 0 ]]; then
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
  esac
fi

cd "${SCRIPT_DIR}"
npm run release:patch -- "$@"
