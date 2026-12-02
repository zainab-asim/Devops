import { ShieldCheck } from 'lucide-react';

function healthTone(status) {
  if (status === 'healthy' || status === 'loading') return status;
  return 'unhealthy';
}

export default function DashboardHeader({ health }) {
  return (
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
        <div className={`status-badge ${healthTone(health.status)}`}>
          <span className="status-dot"></span>
          <span>
            API: {health.status} (v{health.version || '1.0.0'})
          </span>
        </div>
      </div>
    </header>
  );
}
