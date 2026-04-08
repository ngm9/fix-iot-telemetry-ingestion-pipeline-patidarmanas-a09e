# Fix IoT Telemetry Ingestion Pipeline

## Task Overview

You are working on an IoT monitoring platform used by industrial plant operators to track device health in real time. The platform ingests sensor readings (temperature, humidity, pressure) from thousands of devices and evaluates them against configurable safety thresholds to trigger alerts. Plant operators depend on this alerting system for equipment safety — missed alerts and alert spam both have real operational consequences.

The platform consists of two microservices: a **Device Registry Service** that manages device configurations and alert records, and a **Telemetry Ingestion Service** that accepts sensor reading batches and evaluates them for threshold breaches. The system is deployed and running, but it has critical performance and correctness problems that need to be diagnosed and resolved. The ingestion pipeline is too slow, too tightly coupled to survive Device Registry outages, and the alert logic produces both missed alerts and duplicate spam.

Your goal is to make targeted, architecturally sound improvements to the Telemetry Ingestion Service without breaking the existing Device Registry or changing its API contracts.

---

## Service & Database Access

**Microservices:**
- Device Registry Service: `http://<DROPLET_IP>:7001`
- Telemetry Ingestion Service: `http://<DROPLET_IP>:7002`

**Key API Endpoints (Device Registry — do not modify these):**
- `GET /devices/:id` — returns device metadata including `alert_rules` JSONB
- `PUT /devices/:id/alert-rules` — updates alert rules for a device
- `POST /alerts` — creates a new alert record
- `GET /alerts?device_id=&status=` — queries alerts with optional filters

**Key API Endpoints (Telemetry Ingestion — this is what you work on):**
- `POST /telemetry/readings` — accepts a batch of sensor readings
- `GET /health` — health check

**Telemetry Database (PostgreSQL):**
- Host: `<DROPLET_IP>`, Port: `5433`
- Database: `telemetry_db`, User: `telemetry_user`, Password: `telemetry_pass`
- Connect with any PostgreSQL client (psql, DBeaver, pgAdmin, TablePlus)

**Device Registry Database (PostgreSQL):**
- Host: `<DROPLET_IP>`, Port: `5432`
- Database: `registry_db`, User: `registry_user`, Password: `registry_pass`
- Connect with any PostgreSQL client

**Inter-service communication:** Services communicate internally via Docker network using service names. The Telemetry Service calls the Device Registry at `http://device-registry:7001` internally.

---

## Objectives

- The ingestion endpoint accepts a batch of sensor readings, persists them all efficiently, and responds to the caller before any alert evaluation work begins — even if the Device Registry is unavailable
- The system does not permanently lose alert evaluation work if the Telemetry Service restarts or crashes between accepting a batch and finishing alert evaluation
- A reading that falls below a metric's minimum threshold correctly triggers an alert, just as a reading above the maximum threshold does
- Sending multiple readings that all breach the same threshold for the same device produces exactly one active alert, not one per reading
- The Telemetry Service does not call the Device Registry on every reading evaluation — alert rules are cached and reused within a reasonable time window, and the cache eventually reflects rule changes

---

## How to Verify

- **POST** `http://<DROPLET_IP>:7002/telemetry/readings` with a batch of 100 readings for the same device — the response should arrive in under 1 second, and alert evaluation log output should appear *after* the response is sent
- **Stop the `device-registry` container** with `docker stop device-registry`, then POST a batch of readings to the Telemetry Service — it should still respond with 201 (readings persisted), not hang or return 500
- **Query the `alerts` table** in the Device Registry database after sending a reading with `value: -20` for `metric_name: temperature` on a device whose `alert_rules` has `{ "temperature": { "min": -10, "max": 80 } }` — an ACTIVE alert row should exist for that device and rule
- **Send 10 readings** that all breach `temperature.max` for the same device — query `SELECT COUNT(*) FROM alerts WHERE device_id = '<id>' AND rule_name = 'temperature' AND status = 'ACTIVE'` — the count should be exactly 1
- **Send 5 consecutive batches** for the same device and observe logs or add a counter — `GET /devices/:id` on the Device Registry should be called at most once across all 5 batches (within the cache TTL window)
- **Call** `PUT http://<DROPLET_IP>:7001/devices/:id/alert-rules` to update a device's thresholds, then after your cache TTL or invalidation mechanism fires, send a reading that only breaches the new rule — verify a new alert is created using the updated rules

---

## Helpful Tips

- Think about what "decoupled" really means in a distributed system — if the response is sent before evaluation starts, what guarantees do you have about evaluation completing, and what should happen if it doesn't?
- Consider the difference between in-process async (event loop tricks) and durable async (persisted state) — they have very different failure characteristics
- When reasoning about cache TTL, think about the consequences in this specific domain: what is the cost of evaluating a reading against a threshold rule that was updated 30 seconds ago?
- A deduplication check that runs *before* creating an alert requires knowing the current state — think carefully about where that state lives and when it could be stale in a concurrent environment
- Review how PostgreSQL handles multi-row inserts with parameterized queries — the approach that works for 1 row may not be the most efficient for 100 rows