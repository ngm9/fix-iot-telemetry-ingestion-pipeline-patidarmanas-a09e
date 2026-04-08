#!/usr/bin/env bash
set -e

echo "[run.sh] Starting IoT Telemetry Pipeline services..."
docker-compose up -d --build

echo "[run.sh] Waiting for registry-db to be healthy..."
for i in $(seq 1 30); do
  if docker-compose exec -T registry-db pg_isready -U registry_user -d registry_db > /dev/null 2>&1; then
    echo "[run.sh] registry-db is ready."
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "[run.sh] ERROR: registry-db did not become healthy in time."
    docker-compose logs registry-db
    exit 1
  fi
  echo "[run.sh] Waiting for registry-db... ($i/30)"
  sleep 3
done

echo "[run.sh] Waiting for telemetry-db to be healthy..."
for i in $(seq 1 30); do
  if docker-compose exec -T telemetry-db pg_isready -U telemetry_user -d telemetry_db > /dev/null 2>&1; then
    echo "[run.sh] telemetry-db is ready."
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "[run.sh] ERROR: telemetry-db did not become healthy in time."
    docker-compose logs telemetry-db
    exit 1
  fi
  echo "[run.sh] Waiting for telemetry-db... ($i/30)"
  sleep 3
done

echo "[run.sh] Waiting for device-registry service to be healthy..."
for i in $(seq 1 30); do
  if docker-compose exec -T device-registry wget -qO- http://localhost:7001/health > /dev/null 2>&1; then
    echo "[run.sh] device-registry is ready."
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "[run.sh] ERROR: device-registry did not become healthy in time."
    docker-compose logs device-registry
    exit 1
  fi
  echo "[run.sh] Waiting for device-registry... ($i/30)"
  sleep 3
done

echo "[run.sh] Waiting for telemetry-service to be healthy..."
for i in $(seq 1 30); do
  if docker-compose exec -T telemetry-service wget -qO- http://localhost:7002/health > /dev/null 2>&1; then
    echo "[run.sh] telemetry-service is ready."
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "[run.sh] ERROR: telemetry-service did not become healthy in time."
    docker-compose logs telemetry-service
    exit 1
  fi
  echo "[run.sh] Waiting for telemetry-service... ($i/30)"
  sleep 3
done

echo ""
echo "========================================="
echo " All services are up and healthy!"
echo "========================================="
echo " Device Registry:     http://localhost:7001"
echo " Telemetry Service:   http://localhost:7002"
echo " Registry DB:         localhost:5432  (registry_db / registry_user / registry_pass)"
echo " Telemetry DB:        localhost:5433  (telemetry_db / telemetry_user / telemetry_pass)"
echo "========================================="
