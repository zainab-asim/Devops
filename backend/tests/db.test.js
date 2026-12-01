const db = require('../src/db');

describe('Database Module Unit Tests', () => {
  afterEach(() => {
    db.setPool(null);
    delete process.env.DB_HOST;
    delete process.env.DATABASE_URL;
  });

  it('should generate incremental IDs', () => {
    const id1 = db.getNextId();
    const id2 = db.getNextId();
    expect(id2).toBeGreaterThan(id1);
  });

  it('should return health status for in-memory fallback', async () => {
    db.setPool(null);
    const health = await db.getHealth();
    expect(health.status).toBe('healthy');
    expect(health.storage).toBe('in-memory');
    expect(health.connected).toBe(true);
  });

  it('should handle mock pool query successfully', async () => {
    const mockPool = {
      query: jest.fn().mockResolvedValue({ rows: [{ ping: 1 }] }),
      on: jest.fn(),
    };
    db.setPool(mockPool);

    const res = await db.query('SELECT 1');
    expect(res).toBeDefined();
    expect(mockPool.query).toHaveBeenCalledWith('SELECT 1', undefined);

    const health = await db.getHealth();
    expect(health.status).toBe('healthy');
    expect(health.storage).toBe('postgresql');
    expect(health.connected).toBe(true);
  });

  it('should return degraded health if pool query fails', async () => {
    const mockPool = {
      query: jest.fn().mockRejectedValue(new Error('Connection refused')),
      on: jest.fn(),
    };
    db.setPool(mockPool);

    const health = await db.getHealth();
    expect(health.status).toBe('degraded');
    expect(health.storage).toBe('postgresql');
    expect(health.connected).toBe(false);
    expect(health.error).toBe('Connection refused');
  });

  it('should return null on query if pool is null', async () => {
    db.setPool(null);
    const res = await db.query('SELECT 1');
    expect(res).toBeNull();
  });

  it('should initialize database cleanly in memory mode without DB env vars', async () => {
    await expect(db.initializeDatabase()).resolves.toBeUndefined();
  });
});
