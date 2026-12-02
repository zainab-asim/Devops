import { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  Activity,
  Server,
  ShieldCheck,
  ListTodo,
  Inbox,
} from 'lucide-react';

const STATUS_LABEL = {
  todo: 'To do',
  in_progress: 'In progress',
  completed: 'Completed',
};

function formatWhen(iso) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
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
      // Keep the current list if the API is still starting.
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
    fetchTasks();
    const interval = setInterval(fetchHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isModalOpen) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isModalOpen]);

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
  const todoCount = tasks.filter((t) => t.status === 'todo').length;
  const inProgressCount = tasks.filter(
    (t) => t.status === 'in_progress'
  ).length;
  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const completion =
    totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  const healthClass =
    health.status === 'healthy'
      ? 'healthy'
      : health.status === 'loading'
        ? 'loading'
        : 'unhealthy';

  const storageLabel = health.database?.storage
    ? health.database.storage
    : 'local stack';

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <ShieldCheck size={22} />
          </div>
          <div className="brand-copy">
            <h1>CloudPulse DevSecOps</h1>
            <p className="brand-sub">
              Microservices Task Tracker & Observability Portal
            </p>
          </div>
        </div>
        <div className="header-meta">
          {health.environment && (
            <span className="meta-chip">{health.environment}</span>
          )}
          <div className={`status-badge ${healthClass}`}>
            <span className="status-dot"></span>
            <span>
              API: {health.status} (v{health.version || '1.0.0'})
            </span>
          </div>
        </div>
      </header>

      <section className="stats-grid">
        <article className="stat-card accent-sky">
          <div className="stat-top">
            <span className="label">Total Managed Tasks</span>
            <span className="stat-icon">
              <ListTodo size={16} />
            </span>
          </div>
          <div className="value">{totalCount}</div>
        </article>
        <article className="stat-card accent-amber">
          <div className="stat-top">
            <span className="label">In Progress</span>
            <span className="stat-icon">
              <Activity size={16} />
            </span>
          </div>
          <div className="value tone-sky">{inProgressCount}</div>
        </article>
        <article className="stat-card accent-green">
          <div className="stat-top">
            <span className="label">Completed</span>
            <span className="stat-icon">
              <CheckCircle2 size={16} />
            </span>
          </div>
          <div className="value tone-green">{completedCount}</div>
        </article>
        <article className="stat-card accent-indigo">
          <div className="stat-top">
            <span className="label">Infrastructure Status</span>
            <span className="stat-icon">
              <Server size={16} />
            </span>
          </div>
          <div className="value value-compact">
            <Server size={18} />
            <span>Multi-AZ HA</span>
          </div>
          <p className="stat-note">Store: {storageLabel}</p>
        </article>
      </section>

      <section className="board">
        <div className="board-head">
          <div>
            <p className="board-kicker">Work queue</p>
            <h2>
              {completedCount} of {totalCount} complete
            </h2>
          </div>
          <div
            className="meter"
            role="meter"
            aria-valuenow={completion}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Completion"
          >
            <span
              className="meter-fill"
              style={{ width: `${completion}%` }}
            ></span>
            <span className="meter-label">{completion}%</span>
          </div>
        </div>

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
              To Do ({todoCount})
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
          {isLoading ? (
            <div className="empty">
              <p>Loading tasks…</p>
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">
                <Inbox size={22} />
              </div>
              <h3>No tasks found in this view.</h3>
              <p>
                Add a task to track pipeline work, incidents, or follow-ups.
              </p>
            </div>
          ) : (
            filteredTasks.map((task) => {
              const when = formatWhen(task.createdAt);
              return (
                <article
                  key={task.id}
                  className={`task-card status-${task.status}`}
                >
                  <div className="task-content">
                    <div className="task-title">{task.title}</div>
                    {task.description && (
                      <div className="task-desc">{task.description}</div>
                    )}
                    <div className="task-meta">
                      <span className={`badge badge-${task.priority}`}>
                        {task.priority}
                      </span>
                      <span
                        className={`badge badge-status badge-${task.status}`}
                      >
                        {STATUS_LABEL[task.status] || task.status}
                      </span>
                      {when && <span className="task-time">{when}</span>}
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
                </article>
              );
            })
          )}
        </main>
      </section>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-task-title"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="board-kicker">New item</p>
            <h2 id="create-task-title">Create New Task</h2>
            <form onSubmit={handleCreateTask}>
              <div className="form-group">
                <label htmlFor="task-title">Title *</label>
                <input
                  id="task-title"
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g., Set up ALB target tracking"
                  value={newTask.title}
                  onChange={(e) =>
                    setNewTask({ ...newTask, title: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label htmlFor="task-description">Description</label>
                <textarea
                  id="task-description"
                  rows="3"
                  placeholder="Task details and deliverables"
                  value={newTask.description}
                  onChange={(e) =>
                    setNewTask({ ...newTask, description: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label htmlFor="task-priority">Priority</label>
                <select
                  id="task-priority"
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
