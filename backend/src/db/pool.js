// Centralized PostgreSQL connection pool.
// Every query in the app goes through this pool rather than opening
// a new connection each time — this is a big part of why the API
// can sustain high request volume without connection overhead.

const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,                      // max simultaneous connections in the pool
  idleTimeoutMillis: 30000,     // close idle clients after 30s
  connectionTimeoutMillis: 5000 // fail fast if the DB is unreachable
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client', err);
});

module.exports = pool;
