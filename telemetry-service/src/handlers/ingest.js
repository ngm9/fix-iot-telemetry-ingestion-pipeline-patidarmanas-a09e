const axios = require('axios');

const DEVICE_REGISTRY_URL = process.env.DEVICE_REGISTRY_URL || 'http://localhost:7001';

async function ingestReadings(req, res, pool) {
  const { readings } = req.body;

  if (!readings || !Array.isArray(readings) || readings.length === 0) {
    return res.status(400).json({ error: 'readings must be a non-empty array' });
  }

  try {
    for (const reading of readings) {
      await pool.query(
        'INSERT INTO telemetry_readings (device_id, metric_name, value, unit, timestamp) VALUES ($1, $2, $3, $4, $5)',
        [
          reading.deviceId,
          reading.metricName,
          reading.value,
          reading.unit || null,
          reading.timestamp || new Date().toISOString(),
        ]
      );

      await evaluateAlertForReading(reading);
    }

    res.status(201).json({
      message: 'Readings ingested',
      count: readings.length,
    });
  } catch (err) {
    console.error('[telemetry-service] Ingestion error:', err.message);
    res.status(500).json({ error: 'Ingestion failed' });
  }
}

async function evaluateAlertForReading(reading) {
  try {
    const deviceResponse = await axios.get(`${DEVICE_REGISTRY_URL}/devices/${reading.deviceId}`);
    const alertRules = deviceResponse.data.alert_rules;

    const metricRules = alertRules[reading.metricName];
    if (!metricRules) return;

    if (metricRules.max !== undefined && reading.value > metricRules.max) {
      await axios.post(`${DEVICE_REGISTRY_URL}/alerts`, {
        device_id: reading.deviceId,
        rule_name: reading.metricName,
        metric_value: reading.value,
        threshold_value: metricRules.max,
        status: 'ACTIVE',
      });
      console.log(`[telemetry-service] Alert created for device ${reading.deviceId} - ${reading.metricName} exceeded max ${metricRules.max}`);
    }
  } catch (err) {
    console.error('[telemetry-service] Alert evaluation error:', err.message);
  }
}

module.exports = { ingestReadings, evaluateAlertForReading };
