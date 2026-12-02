import DashboardHeader from './components/DashboardHeader';
import StatsGrid from './components/StatsGrid';
import TaskFormModal from './components/TaskFormModal';
import TaskList from './components/TaskList';
import WorkQueue from './components/WorkQueue';
import useTaskBoard from './hooks/useTaskBoard';

export default function App() {
  const board = useTaskBoard();

  return (
    <div className="container">
      <DashboardHeader health={board.health} />
      <StatsGrid
        counts={board.summary.counts}
        storageLabel={board.storageLabel}
      />
      <WorkQueue
        completed={board.summary.counts.completed}
        total={board.summary.counts.all}
        completion={board.summary.completion}
        filters={board.filters}
        activeFilter={board.filter}
        onFilter={board.setFilter}
        onCreate={board.openModal}
      >
        <TaskList
          tasks={board.visibleTasks}
          isLoading={board.isLoading}
          onAdvance={board.advanceTask}
          onDelete={board.removeTask}
        />
      </WorkQueue>
      <TaskFormModal
        open={board.isModalOpen}
        draft={board.draft}
        onChange={board.updateDraft}
        onSubmit={board.submitTask}
        onClose={board.closeModal}
      />
    </div>
  );
}
