const express = require('express');
const { Pool } = require('pg');

const app = express();
app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'registry_db',
  user: process.env.DB_USER || 'registry_user',
  password: process.env.DB_PASSWORD || 'registry_pass',
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'device-registry', timestamp: new Date().toISOString() });
});

app.get('/devices/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM devices WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Device not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('[device-registry] Error fetching device:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/devices/:id/alert-rules', async (req, res) => {
  const { alert_rules } = req.body;
  if (!alert_rules || typeof alert_rules !== 'object') {
    return res.status(400).json({ error: 'alert_rules must be a valid JSON object' });
  }
  try {
    const result = await pool.query(
      'UPDATE devices SET alert_rules = $1 WHERE id = $2 RETURNING *',
      [JSON.stringify(alert_rules), req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Device not found' });
    }
    console.log(`[device-registry] Alert rules updated for device ${req.params.id}`);
    res.json(result.rows[0]);
  } catch (err) {
    console.error('[device-registry] Error updating alert rules:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/alerts', async (req, res) => {
  const { device_id, rule_name, metric_value, threshold_value, status } = req.body;
  if (!device_id || !rule_name || metric_value === undefined || threshold_value === undefined) {
    return res.status(400).json({ error: 'device_id, rule_name, metric_value, and threshold_value are required' });
  }
  try {
    const result = await pool.query(
      'INSERT INTO alerts (device_id, rule_name, metric_value, threshold_value, status) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [device_id, rule_name, metric_value, threshold_value, status || 'ACTIVE']
    );
    console.log(`[device-registry] Alert created for device ${device_id} rule ${rule_name}`);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('[device-registry] Error creating alert:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/alerts', async (req, res) => {
  const { device_id, status } = req.query;
  try {
    let query = 'SELECT * FROM alerts WHERE 1=1';
    const params = [];
    if (device_id) {
      params.push(device_id);
      query += ` AND device_id = $${params.length}`;
    }
    if (status) {
      params.push(status);
      query += ` AND status = $${params.length}`;
    }
    query += ' ORDER BY created_at DESC';
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('[device-registry] Error fetching alerts:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const PORT = parseInt(process.env.PORT || '7001');
app.listen(PORT, () => {
  console.log(`[device-registry] Service running on port ${PORT}`);
});
