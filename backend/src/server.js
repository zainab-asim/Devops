require('dotenv').config();
const app = require('./app');
const db = require('./db');

const PORT = parseInt(process.env.PORT || '5000', 10);

async function start() {
  await db.initializeDatabase();

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[INFO] DevSecOps Backend API running on http://0.0.0.0:${PORT}`
    );
    console.log(
      `[INFO] Health check available at http://0.0.0.0:${PORT}/health`
    );
  });

  // Graceful shutdown handling for container termination
  const gracefulShutdown = (signal) => {
    console.log(
      `[INFO] ${signal} signal received: closing HTTP server gracefully.`
    );
    server.close(() => {
      console.log('[INFO] HTTP server closed.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

start();
