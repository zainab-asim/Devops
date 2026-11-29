const { Pool } = require('pg');

let pool = null;

// In-memory fallback store for development/testing if PostgreSQL is not active
let inMemoryTasks = [
  {
    id: 1,
    title: 'Deploy infrastructure to AWS',
    description: 'Set up VPC, Subnets, ALB, and ASG in two Availability Zones',
    status: 'in_progress',
    priority: 'high',
    createdAt: new Date().toISOString(),
  },
  {
    id: 2,
    title: 'Configure 12-stage CI/CD pipeline',
    description:
      'Implement Gitleaks, ESLint, Hadolint, Snyk, SonarCloud, and Trivy',
    status: 'completed',
    priority: 'critical',
    createdAt: new Date().toISOString(),
  },
  {
    id: 3,
    title: 'Set up CloudWatch alarms & SNS',
    description: 'Configure alarms for 5XX errors and unhealthy targets',
    status: 'todo',
    priority: 'medium',
    createdAt: new Date().toISOString(),
  },
];

let nextId = 4;

function initPool() {
  if (process.env.DATABASE_URL || process.env.DB_HOST) {
    try {
      pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        host: process.env.DB_HOST,
        port: parseInt(process.env.DB_PORT || '5432', 10),
        database: process.env.DB_NAME || 'devsecops_db',
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD,
        ssl:
          process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
        connectionTimeoutMillis: 3000,
      });

      pool.on('error', (err) => {
        console.error(
          'Unexpected error on idle PostgreSQL client:',
          err.message
        );
      });
    } catch (err) {
      console.warn(
        'Failed to initialize PostgreSQL pool, using in-memory store:',
        err.message
      );
      pool = null;
    }
  }
}

async function query(text, params) {
  if (pool) {
    return pool.query(text, params);
  }
  return null;
}

async function getHealth() {
  if (!pool) {
    return { status: 'healthy', storage: 'in-memory', connected: true };
  }
  try {
    const res = await pool.query('SELECT 1 as ping');
    return {
      status: 'healthy',
      storage: 'postgresql',
      connected: res.rows[0].ping === 1,
    };
  } catch (err) {
    return {
      status: 'degraded',
      storage: 'postgresql',
      connected: false,
      error: err.message,
    };
  }
}

async function initializeDatabase() {
  initPool();
  if (pool) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS tasks (
          id SERIAL PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          description TEXT,
          status VARCHAR(50) DEFAULT 'todo',
          priority VARCHAR(50) DEFAULT 'medium',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);
      console.log('Database initialized successfully.');
    } catch (err) {
      console.warn(
        'Could not auto-create database table, falling back to memory mode:',
        err.message
      );
    }
  }
}

module.exports = {
  query,
  getHealth,
  initializeDatabase,
  inMemoryTasks,
  getNextId: () => nextId++,
  setPool: (newPool) => {
    pool = newPool;
  },
};
