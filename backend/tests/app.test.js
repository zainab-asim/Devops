const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');

describe('DevSecOps Backend API Test Suite', () => {
  beforeEach(() => {
    // Reset in-memory database to known state
    db.inMemoryTasks.length = 0;
    db.inMemoryTasks.push(
      {
        id: 1,
        title: 'Initial Task',
        description: 'Test description',
        status: 'todo',
        priority: 'medium',
        createdAt: new Date().toISOString(),
      },
      {
        id: 2,
        title: 'Second Task',
        description: 'Another description',
        status: 'in_progress',
        priority: 'high',
        createdAt: new Date().toISOString(),
      }
    );
  });

  describe('GET /health', () => {
    it('should return 200 and healthy status', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('status', 'healthy');
      expect(res.body).toHaveProperty('version');
      expect(res.body).toHaveProperty('timestamp');
      expect(res.body).toHaveProperty('database');
    });

    it('should handle database degraded state gracefully', async () => {
      // Mock db.getHealth to return degraded
      const originalGetHealth = db.getHealth;
      db.getHealth = jest.fn().mockResolvedValue({
        status: 'degraded',
        storage: 'postgresql',
        connected: false,
        error: 'Connection timeout',
      });

      const res = await request(app).get('/health');
      expect(res.status).toBe(503);
      expect(res.body.status).toBe('unhealthy');

      db.getHealth = originalGetHealth;
    });

    it('should return 503 if getHealth throws an error', async () => {
      const originalGetHealth = db.getHealth;
      db.getHealth = jest.fn().mockRejectedValue(new Error('Fatal DB failure'));

      const res = await request(app).get('/health');
      expect(res.status).toBe(503);
      expect(res.body.status).toBe('unhealthy');
      expect(res.body.error).toBe('Fatal DB failure');

      db.getHealth = originalGetHealth;
    });
  });

  describe('GET /api/info', () => {
    it('should return service metadata and version', async () => {
      const res = await request(app).get('/api/info');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('name');
      expect(res.body).toHaveProperty('version');
      expect(res.body).toHaveProperty('environment');
    });
  });

  describe('GET /api/tasks', () => {
    it('should retrieve list of tasks', async () => {
      const res = await request(app).get('/api/tasks');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.count).toBe(2);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });

  describe('GET /api/tasks/:id', () => {
    it('should retrieve task by ID', async () => {
      const res = await request(app).get('/api/tasks/1');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(1);
      expect(res.body.data.title).toBe('Initial Task');
    });

    it('should return 404 for non-existent task ID', async () => {
      const res = await request(app).get('/api/tasks/9999');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBe('Task not found');
    });

    it('should return 400 for invalid task ID format', async () => {
      const res = await request(app).get('/api/tasks/abc');
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBe('Invalid task ID');
    });
  });

  describe('POST /api/tasks', () => {
    it('should create a new task successfully', async () => {
      const newTask = {
        title: 'New Unit Test Task',
        description: 'Testing task creation',
        status: 'todo',
        priority: 'high',
      };
      const res = await request(app).post('/api/tasks').send(newTask);
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe(newTask.title);
      expect(res.body.data.priority).toBe('high');
      expect(res.body.data).toHaveProperty('id');
    });

    it('should fail with 400 if title is missing or empty', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .send({ description: 'No title' });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBe('Title is required');
    });
  });

  describe('PUT /api/tasks/:id', () => {
    it('should update an existing task', async () => {
      const updates = {
        title: 'Updated Title',
        status: 'completed',
      };
      const res = await request(app).put('/api/tasks/1').send(updates);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe('Updated Title');
      expect(res.body.data.status).toBe('completed');
    });

    it('should return 404 when updating non-existent task', async () => {
      const res = await request(app)
        .put('/api/tasks/9999')
        .send({ title: 'Ghost Task' });
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 when updating with invalid ID', async () => {
      const res = await request(app)
        .put('/api/tasks/xyz')
        .send({ title: 'Invalid' });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('DELETE /api/tasks/:id', () => {
    it('should delete an existing task', async () => {
      const res = await request(app).delete('/api/tasks/1');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const check = await request(app).get('/api/tasks/1');
      expect(check.status).toBe(404);
    });

    it('should return 404 when deleting non-existent task', async () => {
      const res = await request(app).delete('/api/tasks/9999');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('should return 400 when deleting with invalid ID', async () => {
      const res = await request(app).delete('/api/tasks/not-a-number');
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('404 Route handling', () => {
    it('should return 404 for unknown endpoints', async () => {
      const res = await request(app).get('/unknown-endpoint');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBe('Route not found');
    });
  });
});
