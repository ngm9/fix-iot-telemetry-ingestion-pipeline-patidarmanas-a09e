#!/usr/bin/env bash
set -e

echo "[kill.sh] Navigating to task directory..."
cd /root/task

echo "[kill.sh] Stopping and removing all compose-managed resources..."
docker-compose down --rmi all --volumes --remove-orphans || true

echo "[kill.sh] Force-stopping any remaining running containers..."
docker ps -q | xargs -r docker stop || true

echo "[kill.sh] Removing all remaining containers..."
docker ps -aq | xargs -r docker rm -f || true

echo "[kill.sh] Pruning volumes..."
docker volume prune -f || true

echo "[kill.sh] Pruning images..."
docker image prune -a -f || true

echo "[kill.sh] Running full system prune..."
docker system prune -a --volumes -f || true

echo "[kill.sh] Removing task directory..."
rm -rf /root/task || true

echo "[kill.sh] Cleanup completed."
