export const TASK_STATUSES = [
  {
    id: 'todo',
    label: 'To do',
    filterLabel: 'To Do',
    next: 'in_progress',
  },
  {
    id: 'in_progress',
    label: 'In progress',
    filterLabel: 'In Progress',
    next: 'completed',
  },
  {
    id: 'completed',
    label: 'Completed',
    filterLabel: 'Completed',
    next: 'todo',
  },
];

export const TASK_PRIORITIES = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
  { id: 'critical', label: 'Critical' },
];

export const EMPTY_TASK = {
  title: '',
  description: '',
  priority: 'medium',
  status: 'todo',
};

const STATUS_BY_ID = Object.fromEntries(
  TASK_STATUSES.map((status) => [status.id, status])
);

export function nextStatus(status) {
  return STATUS_BY_ID[status]?.next || TASK_STATUSES[0].id;
}

export function statusLabel(status) {
  return STATUS_BY_ID[status]?.label || status;
}

export function summarizeTasks(tasks) {
  const counts = { all: tasks.length };
  TASK_STATUSES.forEach((status) => {
    counts[status.id] = 0;
  });

  tasks.forEach((task) => {
    if (Object.prototype.hasOwnProperty.call(counts, task.status)) {
      counts[task.status] += 1;
    }
  });

  const completion =
    counts.all === 0 ? 0 : Math.round((counts.completed / counts.all) * 100);

  return { counts, completion };
}

export function tasksForFilter(tasks, filter) {
  if (filter === 'all') return tasks;
  return tasks.filter((task) => task.status === filter);
}

export function filterOptions(counts) {
  return [
    { id: 'all', label: 'All', count: counts.all },
    ...TASK_STATUSES.map((status) => ({
      id: status.id,
      label: status.filterLabel,
      count: counts[status.id] || 0,
    })),
  ];
}

export function formatWhen(iso) {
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
