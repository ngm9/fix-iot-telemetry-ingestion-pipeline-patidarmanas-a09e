CREATE TABLE IF NOT EXISTS devices (
  id VARCHAR(36) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  type VARCHAR(100) NOT NULL,
  location VARCHAR(255),
  status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
  owner_id VARCHAR(36),
  alert_rules JSONB NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS alerts (
  id SERIAL PRIMARY KEY,
  device_id VARCHAR(36) NOT NULL REFERENCES devices(id),
  rule_name VARCHAR(100) NOT NULL,
  metric_value NUMERIC NOT NULL,
  threshold_value NUMERIC NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_alerts_device_rule_status ON alerts(device_id, rule_name, status);

INSERT INTO devices (id, name, type, location, status, owner_id, alert_rules) VALUES
  ('device-001', 'Furnace Sensor Alpha', 'temperature', 'Plant A - Zone 1', 'ACTIVE', 'owner-001', '{"temperature": {"max": 80, "min": -10}}'),
  ('device-002', 'Cooling Unit Beta', 'temperature', 'Plant A - Zone 2', 'ACTIVE', 'owner-001', '{"temperature": {"max": 60, "min": 5}}'),
  ('device-003', 'Humidity Monitor Gamma', 'humidity', 'Plant B - Zone 1', 'ACTIVE', 'owner-002', '{"humidity": {"max": 95}}'),
  ('device-004', 'Pressure Gauge Delta', 'pressure', 'Plant B - Zone 2', 'ACTIVE', 'owner-002', '{"pressure": {"max": 150, "min": 10}}'),
  ('device-005', 'Multi-Sensor Epsilon', 'multi', 'Plant C - Zone 1', 'ACTIVE', 'owner-003', '{"temperature": {"max": 75, "min": -5}, "humidity": {"max": 90}}')
ON CONFLICT (id) DO NOTHING;
