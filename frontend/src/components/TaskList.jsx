import { Activity, CheckCircle2, Clock, Inbox, Trash2 } from 'lucide-react';
import { formatWhen, statusLabel } from '../config/tasks';

const STATUS_ICON = {
  todo: { icon: Clock, color: '#94a3b8' },
  in_progress: { icon: Activity, color: '#38bdf8' },
  completed: { icon: CheckCircle2, color: '#4ade80' },
};

function TaskCard({ task, onAdvance, onDelete }) {
  const when = formatWhen(task.createdAt);
  const presentation = STATUS_ICON[task.status] || STATUS_ICON.todo;
  const StatusIcon = presentation.icon;

  return (
    <article className={`task-card status-${task.status}`}>
      <div className="task-content">
        <div className="task-title">{task.title}</div>
        {task.description ? (
          <div className="task-desc">{task.description}</div>
        ) : null}
        <div className="task-meta">
          <span className={`badge badge-${task.priority}`}>
            {task.priority}
          </span>
          <span className={`badge badge-status badge-${task.status}`}>
            {statusLabel(task.status)}
          </span>
          {when ? <span className="task-time">{when}</span> : null}
        </div>
      </div>
      <div className="task-actions">
        <button
          className="btn-icon"
          title="Toggle Status"
          onClick={() => onAdvance(task)}
        >
          <StatusIcon size={18} color={presentation.color} />
        </button>
        <button
          className="btn-icon delete"
          title="Delete Task"
          onClick={() => onDelete(task.id)}
        >
          <Trash2 size={18} />
        </button>
      </div>
    </article>
  );
}

export default function TaskList({ tasks, isLoading, onAdvance, onDelete }) {
  if (isLoading) {
    return (
      <main className="task-list">
        <div className="empty">
          <p>Loading tasks…</p>
        </div>
      </main>
    );
  }

  if (tasks.length === 0) {
    return (
      <main className="task-list">
        <div className="empty">
          <div className="empty-icon">
            <Inbox size={22} />
          </div>
          <h3>No tasks found in this view.</h3>
          <p>Add a task to track pipeline work, incidents, or follow-ups.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="task-list">
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          onAdvance={onAdvance}
          onDelete={onDelete}
        />
      ))}
    </main>
  );
}
