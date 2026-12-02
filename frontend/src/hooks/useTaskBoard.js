import { useCallback, useEffect, useState } from 'react';
import {
  createTask,
  deleteTask,
  getHealth,
  getTasks,
  updateTask,
} from '../api/client';
import {
  EMPTY_TASK,
  filterOptions,
  nextStatus,
  summarizeTasks,
  tasksForFilter,
} from '../config/tasks';

const HEALTH_INTERVAL_MS = 10000;

export default function useTaskBoard() {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [health, setHealth] = useState({ status: 'loading', version: '...' });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY_TASK);

  const loadHealth = useCallback(async () => {
    try {
      setHealth(await getHealth());
    } catch (error) {
      setHealth({
        status: 'unhealthy',
        version: error.status ? 'unknown' : 'offline',
      });
    }
  }, []);

  const loadTasks = useCallback(async () => {
    try {
      const json = await getTasks();
      setTasks(json.data || []);
    } catch {
      // Keep the current list if the API is still starting.
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
    loadTasks();
    const interval = setInterval(loadHealth, HEALTH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [loadHealth, loadTasks]);

  const openModal = useCallback(() => setIsModalOpen(true), []);
  const closeModal = useCallback(() => setIsModalOpen(false), []);

  const updateDraft = useCallback((field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
  }, []);

  const submitTask = useCallback(
    async (event) => {
      event.preventDefault();
      if (!draft.title.trim()) return;

      try {
        const json = await createTask(draft);
        setTasks((current) => [...current, json.data]);
        setDraft(EMPTY_TASK);
        setIsModalOpen(false);
      } catch (error) {
        console.error('Error creating task:', error);
      }
    },
    [draft]
  );

  const advanceTask = useCallback(async (task) => {
    try {
      const json = await updateTask(task.id, {
        status: nextStatus(task.status),
      });
      setTasks((current) =>
        current.map((item) => (item.id === task.id ? json.data : item))
      );
    } catch (error) {
      console.error('Error updating task:', error);
    }
  }, []);

  const removeTask = useCallback(async (id) => {
    try {
      await deleteTask(id);
      setTasks((current) => current.filter((task) => task.id !== id));
    } catch (error) {
      console.error('Error deleting task:', error);
    }
  }, []);

  const summary = summarizeTasks(tasks);

  return {
    health,
    storageLabel: health.database?.storage || 'local stack',
    summary,
    filters: filterOptions(summary.counts),
    filter,
    setFilter,
    visibleTasks: tasksForFilter(tasks, filter),
    isLoading,
    isModalOpen,
    openModal,
    closeModal,
    draft,
    updateDraft,
    submitTask,
    advanceTask,
    removeTask,
  };
}
