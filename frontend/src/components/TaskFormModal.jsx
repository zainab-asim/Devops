import { useEffect } from 'react';
import { TASK_PRIORITIES } from '../config/tasks';

export default function TaskFormModal({
  open,
  draft,
  onChange,
  onSubmit,
  onClose,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-task-title"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="board-kicker">New item</p>
        <h2 id="create-task-title">Create New Task</h2>
        <form onSubmit={onSubmit}>
          <div className="form-group">
            <label htmlFor="task-title">Title *</label>
            <input
              id="task-title"
              type="text"
              required
              autoFocus
              placeholder="e.g., Set up ALB target tracking"
              value={draft.title}
              onChange={(event) => onChange('title', event.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="task-description">Description</label>
            <textarea
              id="task-description"
              rows="3"
              placeholder="Task details and deliverables"
              value={draft.description}
              onChange={(event) => onChange('description', event.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="task-priority">Priority</label>
            <select
              id="task-priority"
              value={draft.priority}
              onChange={(event) => onChange('priority', event.target.value)}
            >
              {TASK_PRIORITIES.map((priority) => (
                <option key={priority.id} value={priority.id}>
                  {priority.label}
                </option>
              ))}
            </select>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Task
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
