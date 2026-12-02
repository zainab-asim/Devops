import { Plus } from 'lucide-react';

export default function WorkQueue({
  completed,
  total,
  completion,
  filters,
  activeFilter,
  onFilter,
  onCreate,
  children,
}) {
  return (
    <section className="board">
      <div className="board-head">
        <div>
          <p className="board-kicker">Work queue</p>
          <h2>
            {completed} of {total} complete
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
          {filters.map((item) => (
            <button
              key={item.id}
              className={`btn-filter ${
                activeFilter === item.id ? 'active' : ''
              }`}
              onClick={() => onFilter(item.id)}
            >
              {item.label} ({item.count})
            </button>
          ))}
        </div>
        <button className="btn-primary" onClick={onCreate}>
          <Plus size={18} /> Add New Task
        </button>
      </div>
      {children}
    </section>
  );
}
