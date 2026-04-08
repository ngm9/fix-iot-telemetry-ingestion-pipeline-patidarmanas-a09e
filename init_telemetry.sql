CREATE TABLE IF NOT EXISTS telemetry_readings (
  id SERIAL PRIMARY KEY,
  device_id VARCHAR(36) NOT NULL,
  metric_name VARCHAR(100) NOT NULL,
  value NUMERIC NOT NULL,
  unit VARCHAR(50),
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_telemetry_device_metric ON telemetry_readings(device_id, metric_name);
CREATE INDEX IF NOT EXISTS idx_telemetry_timestamp ON telemetry_readings(timestamp);
