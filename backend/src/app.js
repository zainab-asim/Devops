const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const taskRoutes = require('./routes/tasks');
const db = require('./db');

const app = express();
const APP_VERSION = process.env.APP_VERSION || '1.0.0';
const ENVIRONMENT = process.env.NODE_ENV || 'development';

// Security and utility middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Log only in non-test environments
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined'));
}

// ALB / Service Health Check endpoint
app.get('/health', async (req, res) => {
  try {
    const dbHealth = await db.getHealth();
    const isHealthy = dbHealth.status === 'healthy';

    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'healthy' : 'unhealthy',
      version: APP_VERSION,
      environment: ENVIRONMENT,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      database: dbHealth,
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      version: APP_VERSION,
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// App & Build info endpoint
app.get('/api/info', (req, res) => {
  res.json({
    name: 'DevSecOps Microservices Task API',
    version: APP_VERSION,
    environment: ENVIRONMENT,
    nodeVersion: process.version,
    commitSha: process.env.GIT_COMMIT_SHA || 'local-dev',
  });
});

// API Routes
app.use('/api/tasks', taskRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found',
  });
});

// Global Error Handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const statusCode = err.status || 500;
  res.status(statusCode).json({
    success: false,
    error: err.message || 'Internal Server Error',
  });
});

module.exports = app;
