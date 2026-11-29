import { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  Activity,
  Server,
  ShieldCheck,
} from 'lucide-react';

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('all');
  const [health, setHealth] = useState({ status: 'loading', version: '...' });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    priority: 'medium',
    status: 'todo',
  });

  const fetchHealth = async () => {
    try {
      const res = await fetch('/health');
      if (res.ok) {
        const data = await res.json();
        setHealth(data);
      } else {
        setHealth({ status: 'unhealthy', version: 'unknown' });
      }
    } catch {
      setHealth({ status: 'unhealthy', version: 'offline' });
    }
  };

  const fetchTasks = async () => {
    try {
      const res = await fetch('/api/tasks');
      if (res.ok) {
        const json = await res.json();
        setTasks(json.data || []);
      }
    } catch {
      // Fallback local items if API is initializing
    }
  };

  useEffect(() => {
    fetchHealth();
    fetchTasks();
    const interval = setInterval(fetchHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;

    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTask),
      });
      if (res.ok) {
        const json = await res.json();
        setTasks((prev) => [...prev, json.data]);
        setNewTask({
          title: '',
          description: '',
          priority: 'medium',
          status: 'todo',
        });
        setIsModalOpen(false);
      }
    } catch (err) {
      console.error('Error creating task:', err);
    }
  };

  const handleToggleStatus = async (task) => {
    const nextStatus =
      task.status === 'completed'
        ? 'todo'
        : task.status === 'todo'
          ? 'in_progress'
          : 'completed';

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        const json = await res.json();
        setTasks((prev) => prev.map((t) => (t.id === task.id ? json.data : t)));
      }
    } catch (err) {
      console.error('Error updating task:', err);
    }
  };

  const handleDeleteTask = async (id) => {
    try {
      const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setTasks((prev) => prev.filter((t) => t.id !== id));
      }
    } catch (err) {
      console.error('Error deleting task:', err);
    }
  };

  const filteredTasks = tasks.filter((task) => {
    if (filter === 'all') return true;
    return task.status === filter;
  });

  const totalCount = tasks.length;
  const inProgressCount = tasks.filter(
    (t) => t.status === 'in_progress'
  ).length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;

  return (
    <div className="container">
      <header>
        <div className="brand">
          <ShieldCheck size={32} color="#38bdf8" />
          <div>
            <h1>CloudPulse DevSecOps</h1>
            <p style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
              Microservices Task Tracker & Observability Portal
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <div
            className={`status-badge ${
              health.status === 'healthy' ? 'healthy' : 'unhealthy'
            }`}
          >
            <span className="status-dot"></span>
            <span>
              API: {health.status} (v{health.version || '1.0.0'})
            </span>
          </div>
        </div>
      </header>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="label">Total Managed Tasks</div>
          <div className="value">{totalCount}</div>
        </div>
        <div className="stat-card">
          <div className="label">In Progress</div>
          <div className="value" style={{ color: '#38bdf8' }}>
            {inProgressCount}
          </div>
        </div>
        <div className="stat-card">
          <div className="label">Completed</div>
          <div className="value" style={{ color: '#4ade80' }}>
            {completedCount}
          </div>
        </div>
        <div className="stat-card">
          <div className="label">Infrastructure Status</div>
          <div
            className="value"
            style={{
              fontSize: '1.25rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <Server size={20} color="#818cf8" />
            <span>Multi-AZ HA</span>
          </div>
        </div>
      </section>

      <div className="action-bar">
        <div className="filter-group">
          <button
            className={`btn-filter ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({totalCount})
          </button>
          <button
            className={`btn-filter ${filter === 'todo' ? 'active' : ''}`}
            onClick={() => setFilter('todo')}
          >
            To Do
          </button>
          <button
            className={`btn-filter ${filter === 'in_progress' ? 'active' : ''}`}
            onClick={() => setFilter('in_progress')}
          >
            In Progress ({inProgressCount})
          </button>
          <button
            className={`btn-filter ${filter === 'completed' ? 'active' : ''}`}
            onClick={() => setFilter('completed')}
          >
            Completed ({completedCount})
          </button>
        </div>

        <button className="btn-primary" onClick={() => setIsModalOpen(true)}>
          <Plus size={18} /> Add New Task
        </button>
      </div>

      <main className="task-list">
        {filteredTasks.length === 0 ? (
          <div
            style={{
              padding: '3rem',
              textAlign: 'center',
              backgroundColor: '#1e293b',
              borderRadius: '0.75rem',
              border: '1px solid #334155',
              color: '#94a3b8',
            }}
          >
            No tasks found in this view.
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div key={task.id} className="task-card">
              <div className="task-content">
                <div className="task-title">{task.title}</div>
                {task.description && (
                  <div className="task-desc">{task.description}</div>
                )}
                <div className="task-meta">
                  <span className={`badge badge-${task.priority}`}>
                    {task.priority}
                  </span>
                  <span className="badge badge-status">
                    {task.status.replace('_', ' ')}
                  </span>
                </div>
              </div>
              <div className="task-actions">
                <button
                  className="btn-icon"
                  title="Toggle Status"
                  onClick={() => handleToggleStatus(task)}
                >
                  {task.status === 'completed' ? (
                    <CheckCircle2 size={18} color="#4ade80" />
                  ) : task.status === 'in_progress' ? (
                    <Activity size={18} color="#38bdf8" />
                  ) : (
                    <Clock size={18} color="#94a3b8" />
                  )}
                </button>
                <button
                  className="btn-icon delete"
                  title="Delete Task"
                  onClick={() => handleDeleteTask(task.id)}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))
        )}
      </main>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Create New Task</h2>
            <form onSubmit={handleCreateTask}>
              <div className="form-group">
                <label>Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Set up ALB target tracking"
                  value={newTask.title}
                  onChange={(e) =>
                    setNewTask({ ...newTask, title: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  rows="3"
                  placeholder="Task details and deliverables"
                  value={newTask.description}
                  onChange={(e) =>
                    setNewTask({ ...newTask, description: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label>Priority</label>
                <select
                  value={newTask.priority}
                  onChange={(e) =>
                    setNewTask({ ...newTask, priority: e.target.value })
                  }
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
