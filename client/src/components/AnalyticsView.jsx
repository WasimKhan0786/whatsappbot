import React from 'react';
import {
  BarChart3,
  TrendingUp,
  ShieldCheck,
  Zap,
  Users,
  Smile,
  CheckCircle2,
  Activity,
} from 'lucide-react';

export default function AnalyticsView({ stats, contacts, logs }) {
  const safeStats = stats || {};
  const safeContacts = Array.isArray(contacts) ? contacts : [];
  const safeLogs = Array.isArray(logs) ? logs : [];

  const sentimentStats = React.useMemo(() => {
    const counts = { HAPPY: 0, INTERESTED: 0, NEUTRAL: 0, FRUSTRATED: 0 };
    safeContacts.forEach((c) => {
      const s = c.sentimentScore || 'NEUTRAL';
      counts[s] = (counts[s] || 0) + 1;
    });
    return counts;
  }, [safeContacts]);

  const logStats = React.useMemo(() => {
    const categories = {
      COMPLEX_AI: 0,
      ROUTINE: 0,
      LOCATION: 0,
      MANUAL: 0,
      OTHER: 0,
    };
    safeLogs.forEach((l) => {
      if (l.routingCategory === 'COMPLEX' || l.routingCategory === 'PERSONAL_AI') {
        categories.COMPLEX_AI++;
      } else if (l.routingCategory === 'ROUTINE') {
        categories.ROUTINE++;
      } else if (l.routingCategory === 'LOCATION') {
        categories.LOCATION++;
      } else if (l.routingCategory === 'MANUAL_TAKEOVER') {
        categories.MANUAL++;
      } else {
        categories.OTHER++;
      }
    });
    return categories;
  }, [safeLogs]);

  const totalLogs = safeLogs.length || 1;
  const processedPercent = Math.min(
    100,
    Math.round(((safeStats.sentReplies || 0) / Math.max(1, safeStats.totalProcessed || 1)) * 100)
  );

  // SVG Donut ring geometry for Delivery Efficiency
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (processedPercent / 100) * ringCircumference;

  const routingRows = [
    { label: 'Complex & Personal AI (Gemini)', count: logStats.COMPLEX_AI, color: 'var(--accent-emerald)' },
    { label: 'Routine Fast Templates', count: logStats.ROUTINE, color: 'var(--accent-cyan)' },
    { label: 'GPS Location Queries', count: logStats.LOCATION, color: 'var(--accent-amber)' },
    { label: 'Manual Human Intervention', count: logStats.MANUAL, color: 'var(--accent-violet)' },
  ];

  return (
    <div className="pro-animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Analytics Hero Header */}
      <div className="pro-hero-banner">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 14,
                background: 'var(--accent-emerald-soft)',
                border: '1px solid rgba(37, 211, 102, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-emerald)',
              }}
            >
              <BarChart3 size={24} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                Performance Analytics & Intelligence
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Real-time audit telemetry, Gemini AI response efficiency, sentiment tracking, and traffic breakdown.
              </p>
            </div>
          </div>

          <span className="pro-badge pro-badge-emerald">
            <Activity size={12} />
            Live Telemetry
          </span>
        </div>
      </div>

      {/* KPI Metric Summary Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div className="pro-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Processed Messages</span>
            <Zap size={16} color="var(--accent-cyan)" />
          </div>
          <div className="pro-kpi-value">{safeStats.totalProcessed || 0}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', marginTop: 8 }}>
            Direct queries evaluated & routed
          </div>
        </div>

        <div className="pro-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Dispatched Replies</span>
            </div>
            <div className="pro-kpi-value" style={{ color: 'var(--accent-emerald)' }}>
              {safeStats.sentReplies || 0}
            </div>
            <div className="pro-tabular" style={{ fontSize: '0.75rem', color: 'var(--accent-emerald)', marginTop: 8 }}>
              {processedPercent}% delivery efficiency
            </div>
          </div>

          <svg width="88" height="88" viewBox="0 0 92 92" aria-label={`${processedPercent}% delivery rate`} style={{ flexShrink: 0 }}>
            <circle cx="46" cy="46" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
            <circle
              cx="46"
              cy="46"
              r={ringRadius}
              fill="none"
              stroke="var(--accent-emerald)"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
              transform="rotate(-90 46 46)"
            />
            <text
              x="46"
              y="50"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="14"
              fontWeight="800"
            >
              {processedPercent}%
            </text>
          </svg>
        </div>

        <div className="pro-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>VIP Contacts</span>
            <Users size={16} color="var(--accent-violet)" />
          </div>
          <div className="pro-kpi-value" style={{ color: 'var(--accent-violet)' }}>
            {safeContacts.length}
          </div>
          <div className="pro-tabular" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 8 }}>
            {safeContacts.filter((c) => c.personalAi?.enabled).length} with Personal AI active
          </div>
        </div>

        <div className="pro-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Ignored / Blocked</span>
            <ShieldCheck size={16} color="var(--accent-amber)" />
          </div>
          <div className="pro-kpi-value" style={{ color: 'var(--accent-amber)' }}>
            {safeStats.ignoredCount || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 8 }}>
            Unauthorized non-whitelist numbers
          </div>
        </div>
      </div>

      {/* Two Columns: Routing Distribution & Sentiment Analysis */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18 }}>
        <div className="pro-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 18 }}>
            <TrendingUp size={18} color="var(--accent-emerald)" />
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Message Classification & Routing
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {routingRows.map((row) => {
              const pct = Math.round((row.count / totalLogs) * 100);
              return (
                <div key={row.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 6 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{row.label}</span>
                    <span className="pro-tabular" style={{ color: row.color, fontWeight: 700 }}>
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div style={{ height: 7, borderRadius: 999, background: 'rgba(255, 255, 255, 0.07)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        borderRadius: 999,
                        background: row.color,
                        transition: 'width 0.35s ease',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="pro-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 18 }}>
            <Smile size={18} color="var(--accent-amber)" />
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              VIP Contact Sentiment Distribution
            </h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--accent-emerald-soft)', border: '1px solid rgba(37, 211, 102, 0.25)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--accent-emerald)', fontWeight: 700, marginBottom: 6 }}>
                HAPPY / FRIENDLY
              </div>
              <div className="pro-kpi-value" style={{ fontSize: '1.5rem', color: 'var(--accent-emerald)' }}>
                {sentimentStats.HAPPY}
              </div>
            </div>

            <div style={{ padding: 14, borderRadius: 12, background: 'var(--accent-cyan-soft)', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--accent-cyan)', fontWeight: 700, marginBottom: 6 }}>
                INTERESTED
              </div>
              <div className="pro-kpi-value" style={{ fontSize: '1.5rem', color: 'var(--accent-cyan)' }}>
                {sentimentStats.INTERESTED}
              </div>
            </div>

            <div style={{ padding: 14, borderRadius: 12, background: 'rgba(148, 163, 184, 0.1)', border: '1px solid rgba(148, 163, 184, 0.2)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: 6 }}>
                NEUTRAL
              </div>
              <div className="pro-kpi-value" style={{ fontSize: '1.5rem', color: 'var(--text-secondary)' }}>
                {sentimentStats.NEUTRAL}
              </div>
            </div>

            <div style={{ padding: 14, borderRadius: 12, background: 'var(--accent-rose-soft)', border: '1px solid rgba(244, 63, 94, 0.25)' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--accent-rose)', fontWeight: 700, marginBottom: 6 }}>
                CONCERNED / FRUSTRATED
              </div>
              <div className="pro-kpi-value" style={{ fontSize: '1.5rem', color: 'var(--accent-rose)' }}>
                {sentimentStats.FRUSTRATED}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
