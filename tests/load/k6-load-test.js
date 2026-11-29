import http from 'k6/http';
import { check, sleep } from 'k6';

// ==============================================================================
// k6 Scalability & Load Test Script for DevSecOps ASG Target Tracking
// Demonstrates scale-out under heavy load and scale-in after load reduction.
// Run with: k6 run --env TARGET_URL=http://<ALB-DNS-NAME> tests/load/k6-load-test.js
// ==============================================================================

const TARGET_URL = __ENV.TARGET_URL || 'http://localhost';

export const options = {
  stages: [
    { duration: '1m', target: 20 },   // Warm up: ramp up to 20 users
    { duration: '3m', target: 100 },  // Scale-out trigger: ramp to 100 concurrent users
    { duration: '4m', target: 250 },  // Peak load: sustained heavy traffic to drive CPU > 50%
    { duration: '2m', target: 50 },   // Cool-down: traffic drops
    { duration: '2m', target: 0 },    // Scale-in trigger: verify ASG scales back down to min 2
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],    // Less than 1% errors during scale-out
    http_req_duration: ['p(95)<1500'], // 95% of requests should be under 1.5 seconds
  },
};

export default function () {
  // 1. Hit frontend root
  const resFrontend = http.get(`${TARGET_URL}/`);
  check(resFrontend, {
    'frontend status is 200': (r) => r.status === 200,
  });

  // 2. Hit backend health endpoint
  const resHealth = http.get(`${TARGET_URL}/health`);
  check(resHealth, {
    'health status is 200': (r) => r.status === 200,
    'health returns healthy': (r) => r.body.includes('healthy'),
  });

  // 3. Hit tasks API
  const resTasks = http.get(`${TARGET_URL}/api/tasks`);
  check(resTasks, {
    'tasks status is 200': (r) => r.status === 200,
  });

  // 4. Create task occasionally to exercise database and CPU
  if (Math.random() < 0.2) {
    const payload = JSON.stringify({
      title: `Load Test Task ${Date.now()}`,
      description: 'k6 automated load simulation probe',
      priority: 'medium',
      status: 'in_progress',
    });

    const params = {
      headers: { 'Content-Type': 'application/json' },
    };

    const resCreate = http.post(`${TARGET_URL}/api/tasks`, payload, params);
    check(resCreate, {
      'create task returns 201': (r) => r.status === 201,
    });
  }

  sleep(0.5);
}
