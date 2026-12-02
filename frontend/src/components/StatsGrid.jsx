import { Activity, CheckCircle2, ListTodo, Server } from 'lucide-react';

function StatCard({
  label,
  icon: Icon,
  accent,
  value,
  valueClassName = '',
  compact,
  note,
}) {
  return (
    <article className={`stat-card ${accent}`}>
      <div className="stat-top">
        <span className="label">{label}</span>
        <span className="stat-icon">
          <Icon size={16} />
        </span>
      </div>
      {compact ? (
        <div className="value value-compact">
          <Icon size={18} />
          <span>{compact}</span>
        </div>
      ) : (
        <div className={`value ${valueClassName}`}>{value}</div>
      )}
      {note ? <p className="stat-note">{note}</p> : null}
    </article>
  );
}

export default function StatsGrid({ counts, storageLabel }) {
  const cards = [
    {
      key: 'total',
      label: 'Total Managed Tasks',
      icon: ListTodo,
      accent: 'accent-sky',
      value: counts.all,
    },
    {
      key: 'progress',
      label: 'In Progress',
      icon: Activity,
      accent: 'accent-amber',
      value: counts.in_progress,
      valueClassName: 'tone-sky',
    },
    {
      key: 'done',
      label: 'Completed',
      icon: CheckCircle2,
      accent: 'accent-green',
      value: counts.completed,
      valueClassName: 'tone-green',
    },
    {
      key: 'infra',
      label: 'Infrastructure Status',
      icon: Server,
      accent: 'accent-indigo',
      compact: 'Multi-AZ HA',
      note: `Store: ${storageLabel}`,
    },
  ];

  return (
    <section className="stats-grid">
      {cards.map((card) => (
        <StatCard key={card.key} {...card} />
      ))}
    </section>
  );
}
