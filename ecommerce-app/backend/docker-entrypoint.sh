#!/bin/sh
set -e

CTRL_URL="${CONTROL_PLANE_URL:-${ORCHESTRATOR_URL:-http://control-plane:8081}}"
echo "[ShopSphere] Waiting for Control Plane at $CTRL_URL..."

ATTEMPTS=0
until wget -qO- "$CTRL_URL/actuator/health" >/dev/null 2>&1; do
  ATTEMPTS=$((ATTEMPTS + 1))
  if [ "$ATTEMPTS" -ge 60 ]; then
    echo "[ShopSphere] Control Plane did not respond within timeout; attempting startup..."
    break
  fi
  sleep 2
done

if [ ! -f orchestrator-config.json ] || [ "${AUTO_SETUP_ORCHESTRATOR:-false}" = "true" ]; then
  echo "[ShopSphere] Running setup-orchestrator-v2.js..."
  node setup-orchestrator-v2.js || echo "[ShopSphere] Warning: setup-orchestrator-v2.js failed."
fi

exec node server.js
