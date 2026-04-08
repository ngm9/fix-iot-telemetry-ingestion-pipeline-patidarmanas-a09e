const express = require('express');
const { Pool } = require('pg');
const { ingestReadings } = require('./handlers/ingest');

const app = express();
app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'telemetry_db',
  user: process.env.DB_USER || 'telemetry_user',
  password: process.env.DB_PASSWORD || 'telemetry_pass',
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'telemetry-service', timestamp: new Date().toISOString() });
});

app.post('/telemetry/readings', (req, res) => ingestReadings(req, res, pool));

const PORT = parseInt(process.env.PORT || '7002');
app.listen(PORT, () => {
  console.log(`[telemetry-service] Service running on port ${PORT}`);
});
