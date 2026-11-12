import React from 'react';
import {
  BarChart3,
  TrendingUp,
  PieChart,
  ShieldCheck,
  Zap,
  Users,
  Smile,
  Frown,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';

export default function AnalyticsView({ stats, contacts, logs }) {
  const safeStats = stats || {};
  const safeContacts = Array.isArray(contacts) ? contacts : [];
  const safeLogs = Array.isArray(logs) ? logs : [];

  // Aggregate sentiment metrics from VIP contacts
  const sentimentStats = React.useMemo(() => {
    const counts = { HAPPY: 0, INTERESTED: 0, NEUTRAL: 0, FRUSTRATED: 0 };
    safeContacts.forEach((c) => {
      const s = c.sentimentScore || 'NEUTRAL';
      counts[s] = (counts[s] || 0) + 1;
    });
    return counts;
  }, [safeContacts]);

  // Aggregate message status from logs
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Analytics Header */}
      <div
        className="card"
        style={{
          background: 'linear-gradient(135deg, rgba(37, 211, 102, 0.08) 0%, rgba(14, 165, 233, 0.08) 100%)',
          borderColor: 'rgba(37, 211, 102, 0.2)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'rgba(37, 211, 102, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#25D366',
            }}
          >
            <BarChart3 size={24} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: '#f8fafc' }}>
              Performance Analytics & Intelligence
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#94a3b8' }}>
              Real-time audit telemetry, Gemini AI response efficiency, sentiment tracking, and traffic breakdown.
            </p>
          </div>
        </div>
      </div>

      {/* KPI Metric Summary Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 500 }}>Processed Messages</span>
            <Zap size={16} color="#38bdf8" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#f8fafc' }}>
            {safeStats.totalProcessed || 0}
          </div>
          <div style={{ fontSize: '0.74rem', color: '#38bdf8', marginTop: 4 }}>
            Direct queries evaluated & routed
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 500 }}>Dispatched Replies</span>
            <CheckCircle2 size={16} color="#25D366" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#25D366' }}>
            {safeStats.sentReplies || 0}
          </div>
          <div style={{ fontSize: '0.74rem', color: '#25D366', marginTop: 4 }}>
            {processedPercent}% reply delivery rate
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 500 }}>VIP Contacts</span>
            <Users size={16} color="#a855f7" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#a855f7' }}>
            {safeContacts.length}
          </div>
          <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>
            {safeContacts.filter((c) => c.personalAi?.enabled).length} with Personal AI active
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 500 }}>Ignored / Blocked</span>
            <ShieldCheck size={16} color="#f59e0b" />
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#f59e0b' }}>
            {safeStats.ignoredCount || 0}
          </div>
          <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>
            Unauthorized non-whitelist numbers
          </div>
        </div>
      </div>

      {/* Two Columns: Routing Distribution & Sentiment Analysis */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        {/* Routing Category Breakdown */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <TrendingUp size={18} color="#25D366" />
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 600, color: '#f8fafc' }}>
              Message Classification & Routing
            </h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                <span style={{ color: '#cbd5e1' }}>Complex & Personal AI (Gemini)</span>
                <span style={{ color: '#25D366', fontWeight: 600 }}>{logStats.COMPLEX_AI}</span>
              </div>
              <div style={{ height: 6, borderRadius: 3, background: 'rgba(255, 255, 255, 0.08)', overflow: 'hidden' }}>
                <div style={{ width: `${Math.round((logStats.COMPLEX_AI / totalLogs) * 100)}%`, height: '100%', background: '#25D366' }} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                <span style={{ color: '#cbd5e1' }}>Routine Fast Templates</span>
                <span style={{ color: '#38bdf8', fontWeight: 600 }}>{logStats.ROUTINE}</span>
              </div>
              <div style={{ height: 6, borderRadius: 3, background: 'rgba(255, 255, 255, 0.08)', overflow: 'hidden' }}>
                <div style={{ width: `${Math.round((logStats.ROUTINE / totalLogs) * 100)}%`, height: '100%', background: '#38bdf8' }} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                <span style={{ color: '#cbd5e1' }}>GPS Location Queries</span>
                <span style={{ color: '#f59e0b', fontWeight: 600 }}>{logStats.LOCATION}</span>
              </div>
              <div style={{ height: 6, borderRadius: 3, background: 'rgba(255, 255, 255, 0.08)', overflow: 'hidden' }}>
                <div style={{ width: `${Math.round((logStats.LOCATION / totalLogs) * 100)}%`, height: '100%', background: '#f59e0b' }} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                <span style={{ color: '#cbd5e1' }}>Manual Human Intervention</span>
                <span style={{ color: '#a855f7', fontWeight: 600 }}>{logStats.MANUAL}</span>
              </div>
              <div style={{ height: 6, borderRadius: 3, background: 'rgba(255, 255, 255, 0.08)', overflow: 'hidden' }}>
                <div style={{ width: `${Math.round((logStats.MANUAL / totalLogs) * 100)}%`, height: '100%', background: '#a855f7' }} />
              </div>
            </div>
          </div>
        </div>

        {/* Sentiment Analysis from CRM Leads */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <Smile size={18} color="#facc15" />
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 600, color: '#f8fafc' }}>
              VIP Contact Sentiment Distribution
            </h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
            <div style={{ padding: 12, borderRadius: 8, background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.2)' }}>
              <div style={{ fontSize: '0.74rem', color: '#86efac', fontWeight: 600, marginBottom: 4 }}>HAPPY / FRIENDLY</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#22c55e' }}>{sentimentStats.HAPPY}</div>
            </div>

            <div style={{ padding: 12, borderRadius: 8, background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
              <div style={{ fontSize: '0.74rem', color: '#7dd3fc', fontWeight: 600, marginBottom: 4 }}>INTERESTED</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#38bdf8' }}>{sentimentStats.INTERESTED}</div>
            </div>

            <div style={{ padding: 12, borderRadius: 8, background: 'rgba(148, 163, 184, 0.1)', border: '1px solid rgba(148, 163, 184, 0.2)' }}>
              <div style={{ fontSize: '0.74rem', color: '#cbd5e1', fontWeight: 600, marginBottom: 4 }}>NEUTRAL</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#94a3b8' }}>{sentimentStats.NEUTRAL}</div>
            </div>

            <div style={{ padding: 12, borderRadius: 8, background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
              <div style={{ fontSize: '0.74rem', color: '#fca5a5', fontWeight: 600, marginBottom: 4 }}>CONCERNED / FRUSTRATED</div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#f87171' }}>{sentimentStats.FRUSTRATED}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

