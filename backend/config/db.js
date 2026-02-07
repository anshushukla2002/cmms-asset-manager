const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
  connectionTimeoutMillis: 5000, // Fail fast (5 seconds) if DB is down
});

// --- ACTIVE CONNECTION TEST ---
pool.connect()
  .then(client => {
    console.log('✅ DATABASE CONNECTED SUCCESSFULLY');
    client.release();
  })
  .catch(err => {
    console.error('❌ DATABASE CONNECTION FAILED:', err.message);
    console.error('👉 CHECK YOUR .env FILE: Is the password correct? Is Postgres running?');
  });

module.exports = pool;