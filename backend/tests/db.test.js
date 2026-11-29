const db = require('../src/db');

describe('Database Module Unit Tests', () => {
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

    db.setPool(null);
  });

  it('should return null on query if pool is null', async () => {
    db.setPool(null);
    const res = await db.query('SELECT 1');
    expect(res).toBeNull();
  });
});
