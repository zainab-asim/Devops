#!/usr/bin/env bash
set -euo pipefail

TARGET_TAG="${1:?Previous image tag is required}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "Starting CloudPulse rollback to $TARGET_TAG"

bash "$SCRIPT_DIR/deploy.sh" "$TARGET_TAG"

echo "Rolling rollback completed: $TARGET_TAG"
