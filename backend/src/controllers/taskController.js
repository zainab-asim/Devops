const db = require('../db');

async function getTasks(req, res) {
  try {
    const pgResult = await db.query(
      'SELECT id, title, description, status, priority, created_at as "createdAt" FROM tasks ORDER BY id ASC'
    );
    if (pgResult) {
      return res.json({
        success: true,
        count: pgResult.rows.length,
        data: pgResult.rows,
      });
    }
    return res.json({
      success: true,
      count: db.inMemoryTasks.length,
      data: db.inMemoryTasks,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

async function getTaskById(req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, error: 'Invalid task ID' });
    }

    const pgResult = await db.query(
      'SELECT id, title, description, status, priority, created_at as "createdAt" FROM tasks WHERE id = $1',
      [id]
    );
    if (pgResult) {
      if (pgResult.rows.length === 0) {
        return res
          .status(404)
          .json({ success: false, error: 'Task not found' });
      }
      return res.json({ success: true, data: pgResult.rows[0] });
    }

    const task = db.inMemoryTasks.find((t) => t.id === id);
    if (!task) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }
    return res.json({ success: true, data: task });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

async function createTask(req, res) {
  try {
    const {
      title,
      description,
      status = 'todo',
      priority = 'medium',
    } = req.body;
    if (!title || typeof title !== 'string' || title.trim() === '') {
      return res
        .status(400)
        .json({ success: false, error: 'Title is required' });
    }

    const validStatuses = ['todo', 'in_progress', 'completed'];
    const validPriorities = ['low', 'medium', 'high', 'critical'];

    const taskStatus = validStatuses.includes(status) ? status : 'todo';
    const taskPriority = validPriorities.includes(priority)
      ? priority
      : 'medium';

    const pgResult = await db.query(
      'INSERT INTO tasks (title, description, status, priority) VALUES ($1, $2, $3, $4) RETURNING id, title, description, status, priority, created_at as "createdAt"',
      [title.trim(), description || '', taskStatus, taskPriority]
    );

    if (pgResult) {
      return res.status(201).json({ success: true, data: pgResult.rows[0] });
    }

    const newTask = {
      id: db.getNextId(),
      title: title.trim(),
      description: description || '',
      status: taskStatus,
      priority: taskPriority,
      createdAt: new Date().toISOString(),
    };
    db.inMemoryTasks.push(newTask);
    return res.status(201).json({ success: true, data: newTask });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

async function updateTask(req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, error: 'Invalid task ID' });
    }

    const { title, description, status, priority } = req.body;

    const pgResult = await db.query(
      `UPDATE tasks
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           status = COALESCE($3, status),
           priority = COALESCE($4, priority)
       WHERE id = $5
       RETURNING id, title, description, status, priority, created_at as "createdAt"`,
      [title ? title.trim() : null, description, status, priority, id]
    );

    if (pgResult) {
      if (pgResult.rows.length === 0) {
        return res
          .status(404)
          .json({ success: false, error: 'Task not found' });
      }
      return res.json({ success: true, data: pgResult.rows[0] });
    }

    const task = db.inMemoryTasks.find((t) => t.id === id);
    if (!task) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }

    if (title !== undefined) task.title = title.trim();
    if (description !== undefined) task.description = description;
    if (status !== undefined) task.status = status;
    if (priority !== undefined) task.priority = priority;

    return res.json({ success: true, data: task });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

async function deleteTask(req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, error: 'Invalid task ID' });
    }

    const pgResult = await db.query(
      'DELETE FROM tasks WHERE id = $1 RETURNING id',
      [id]
    );
    if (pgResult) {
      if (pgResult.rows.length === 0) {
        return res
          .status(404)
          .json({ success: false, error: 'Task not found' });
      }
      return res.json({
        success: true,
        message: `Task ${id} deleted successfully`,
      });
    }

    const index = db.inMemoryTasks.findIndex((t) => t.id === id);
    if (index === -1) {
      return res.status(404).json({ success: false, error: 'Task not found' });
    }
    db.inMemoryTasks.splice(index, 1);
    return res.json({
      success: true,
      message: `Task ${id} deleted successfully`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

module.exports = {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
};
