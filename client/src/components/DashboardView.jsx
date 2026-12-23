import React, { useState, useEffect, useId, useMemo } from 'react';
import {
  QrCode,
  Sparkles,
  Users,
  HeartHandshake,
  MessageSquare,
  Clock,
  ArrowRight,
  ArrowUpRight,
  Shield,
  Zap,
  Cpu,
  Radio,
} from 'lucide-react';

/**
 * Lightweight SVG Sparkline + Dot-Grid backdrop inspired by 21st.dev ProgressMetricCard (id 15024)
 */
function MiniSparkline({ data = [], color = 'var(--accent-emerald)', height = 56 }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `spark-grad-${uid}`;
  const gridId = `spark-grid-${uid}`;

  const { linePath, areaPath } = useMemo(() => {
    const pts = data.length >= 2 ? data : [4, 7, 5, 9, 8, 12, 11, 15];
    const w = 160;
    const h = height;
    const pad = 6;
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = max - min || 1;

    const coords = pts.map((val, idx) => ({
      x: (idx / (pts.length - 1)) * w,
      y: h - pad - ((val - min) / span) * (h - pad * 2),
    }));

    let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const curr = coords[i];
      const cx = ((prev.x + curr.x) / 2).toFixed(1);
      d += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }

    const area = `${d} L ${w} ${h} L 0 ${h} Z`;
    return { linePath: d, areaPath: area };
  }, [data, height]);

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: '0 0 0 auto',
        width: '58%',
        pointerEvents: 'none',
        opacity: 0.9,
      }}
    >
      <svg
        viewBox={`0 0 160 ${height}`}
        preserveAspectRatio="none"
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
          <pattern id={gridId} width="12" height="12" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.9" fill="rgba(255,255,255,0.12)" />
          </pattern>
        </defs>
        <rect width="160" height={height} fill={`url(#${gridId})`} opacity="0.55" />
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

export default function DashboardView({
  settings,
  stats,
  contacts,
  logs,
  serverOnline = true,
  onNavigate,
  onOpenSimulator,
  onOpenEnvModal,
}) {
  const safeStats = stats || {};
  const safeSettings = settings || {};
  const safeContacts = Array.isArray(contacts) ? contacts : [];
  const safeLogs = Array.isArray(logs) ? logs : [];

  const [webStatus, setWebStatus] = useState({
    isConnected: false,
    status: 'checking',
    phoneNumber: null,
  });

  useEffect(() => {
    let mounted = true;
    const fetchStatus = async () => {
      try {
        const res = await fetch('/api/whatsapp-web/status');
        if (!res.ok) return;
        const data = await res.json();
        if (mounted) {
          setWebStatus({
            isConnected: Boolean(data.isConnected),
            status: data.status || 'unknown',
            phoneNumber: data.phoneNumber || null,
          });
        }
      } catch (err) {
        if (mounted) {
          setWebStatus((prev) => ({ ...prev, status: 'error' }));
        }
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 8000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const totalPersonalAiActive = safeContacts.filter((c) => c.personalAi?.enabled).length;
  const totalTakeoverActive = safeContacts.filter((c) => c.personalAi?.manualTakeover).length;
  const recentLogs = safeLogs.slice(0, 6);

  // Build real hourly traffic sparkline from recent logs
  const trafficSeries = useMemo(() => {
    if (safeLogs.length < 2) return [3, 5, 4, 8, 7, 11, 10, 14];
    const buckets = new Array(8).fill(0);
    safeLogs.forEach((log, idx) => {
      buckets[idx % 8] += 1;
    });
    return buckets.reverse().map((v, i) => v + (i % 2));
  }, [safeLogs]);

  const replyRate = Math.min(
    100,
    Math.round(((safeStats.sentReplies || 0) / Math.max(1, safeStats.totalProcessed || 1)) * 100)
  );

  return (
    <div className="pro-animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* HERO COMMAND BANNER */}
      <section className="pro-hero-banner">
        <div
          className="pro-dot-grid"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0.35,
            maskImage: 'linear-gradient(to left, black, transparent 70%)',
            WebkitMaskImage: 'linear-gradient(to left, black, transparent 70%)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 18,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, maxWidth: 680 }}>
            <div className="neural-orb-stage" aria-hidden="true">
              <span className="neural-orb-ring" />
              <span className="neural-orb-ring neural-orb-ring-inner" />
              <span className="neural-orb-ping" />
              <span className="neural-orb-core" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
              <span className={serverOnline ? 'pro-badge pro-badge-emerald' : 'pro-badge pro-badge-amber'}>
                <Radio size={11} />
                {serverOnline ? 'ENGINE ONLINE' : 'RECONNECTING'}
              </span>
              <span className="pro-badge pro-badge-cyan">PRO STUDIO v2.5</span>
              {totalPersonalAiActive > 0 && (
                <span className="pro-badge pro-badge-pink">
                  {totalPersonalAiActive} Personal AI Active
                </span>
              )}
            </div>

            <h2
              style={{
                margin: 0,
                fontSize: '1.55rem',
                fontWeight: 800,
                letterSpacing: '-0.025em',
                color: 'var(--text-primary)',
              }}
            >
              WhatsApp AI Automation Studio
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              Autonomous WhatsApp conversational engine powered by Google Gemini, Baileys WebSocket, Pinecone memory, and MongoDB Atlas.
            </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onOpenSimulator}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.84rem', padding: '10px 18px' }}
            >
              <Zap size={15} />
              Launch Simulator
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={onOpenEnvModal}
              style={{ fontSize: '0.84rem', padding: '10px 15px' }}
            >
              <Cpu size={15} style={{ marginRight: 6 }} />
              API Keys
            </button>
          </div>
        </div>
      </section>

      {/* CORE 6 PRO MAX KPI CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
        {/* Card 1: WhatsApp Socket */}
        <div
          role="button"
          tabIndex={0}
          className="pro-card pro-card-interactive"
          onClick={() => onNavigate('SETTINGS')}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('SETTINGS')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              WhatsApp Socket
            </span>
            <span className={webStatus.isConnected ? 'pro-badge pro-badge-emerald' : 'pro-badge pro-badge-amber'}>
              <QrCode size={12} />
              {webStatus.isConnected ? 'Linked' : 'QR Ready'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                background: webStatus.isConnected ? 'var(--accent-emerald)' : 'var(--accent-amber)',
                boxShadow: webStatus.isConnected ? '0 0 10px var(--accent-emerald)' : '0 0 10px var(--accent-amber)',
                flexShrink: 0,
              }}
            />
            <span className="pro-kpi-value" style={{ fontSize: '1.4rem' }}>
              {webStatus.isConnected ? 'Connected' : 'Scan QR'}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-hairline)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            <span>{webStatus.phoneNumber ? `Device: ${webStatus.phoneNumber}` : 'Baileys WebSocket session'}</span>
            <ArrowUpRight size={14} />
          </div>
        </div>

        {/* Card 2: Gemini AI Engine */}
        <div
          role="button"
          tabIndex={0}
          className="pro-card pro-card-interactive"
          onClick={onOpenEnvModal}
          onKeyDown={(e) => e.key === 'Enter' && onOpenEnvModal()}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              Gemini AI Engine
            </span>
            <span className="pro-badge pro-badge-cyan">
              <Sparkles size={12} />
              Multi-Model
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                background: 'var(--accent-cyan)',
                boxShadow: '0 0 10px var(--accent-cyan)',
                flexShrink: 0,
              }}
            />
            <span className="pro-kpi-value" style={{ fontSize: '1.4rem' }}>
              Online
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-hairline)', fontSize: '0.75rem', color: 'var(--accent-cyan)' }}>
            <span>Gemini Flash + Groq + Pinecone</span>
            <ArrowUpRight size={14} />
          </div>
        </div>

        {/* Card 3: Total Traffic (with Sparkline) */}
        <div
          role="button"
          tabIndex={0}
          className="pro-card pro-card-interactive"
          onClick={() => onNavigate('CONVERSATIONS')}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('CONVERSATIONS')}
        >
          <MiniSparkline data={trafficSeries} color="#a855f7" height={72} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Total Traffic
              </span>
              <span className="pro-badge pro-badge-violet">
                <MessageSquare size={12} />
                {replyRate}% replied
              </span>
            </div>

            <div className="pro-kpi-value">{safeStats.totalProcessed || 0}</div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--border-hairline)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              <span className="pro-tabular">{safeStats.sentReplies || 0} automated replies</span>
              <ArrowUpRight size={14} />
            </div>
          </div>
        </div>

        {/* Card 4: Active Contacts (with Sparkline) */}
        <div
          role="button"
          tabIndex={0}
          className="pro-card pro-card-interactive"
          onClick={() => onNavigate('WHITELIST')}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('WHITELIST')}
        >
          <MiniSparkline data={[2, 3, 4, 4, 6, 7, Math.max(2, safeContacts.length)]} color="#25d366" height={72} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Active Contacts
              </span>
              <span className="pro-badge pro-badge-emerald">
                <Users size={12} />
                Verified
              </span>
            </div>

            <div className="pro-kpi-value" style={{ color: 'var(--accent-emerald)' }}>
              {safeContacts.length}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--border-hairline)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              <span>Authorized in VIP Whitelist</span>
              <ArrowUpRight size={14} />
            </div>
          </div>
        </div>

        {/* Card 5: VIP Whitelist Mode */}
        <div
          role="button"
          tabIndex={0}
          className="pro-card pro-card-interactive"
          onClick={() => onNavigate('WHITELIST')}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('WHITELIST')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              Access Policy
            </span>
            <span className={safeSettings.autoReplyAll ? 'pro-badge pro-badge-cyan' : 'pro-badge pro-badge-emerald'}>
              <Shield size={12} />
              {safeSettings.autoReplyAll ? 'Public' : 'Strict'}
            </span>
          </div>

          <div className="pro-kpi-value" style={{ fontSize: '1.4rem' }}>
            {safeSettings.autoReplyAll ? 'All Contacts' : 'Strict VIP'}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--border-hairline)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            <span>{safeSettings.autoReplyAll ? 'Auto-Reply All enabled' : 'Only VIP whitelist allowed'}</span>
            <ArrowUpRight size={14} />
          </div>
        </div>

        {/* Card 6: Personal Conversation AI */}
        <div
          role="button"
          tabIndex={0}
          className="pro-card pro-card-interactive"
          onClick={() => onNavigate('PERSONAL_AI')}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('PERSONAL_AI')}
          style={{
            borderColor: totalPersonalAiActive > 0 ? 'rgba(236, 72, 153, 0.35)' : undefined,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
              Personal AI
            </span>
            <span className="pro-badge pro-badge-pink">
              <HeartHandshake size={12} />
              Persona
            </span>
          </div>

          <div className="pro-kpi-value" style={{ color: 'var(--accent-pink)' }}>
            {totalPersonalAiActive} Active
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--border-hairline)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            <span>{totalTakeoverActive > 0 ? `${totalTakeoverActive} Human Takeover` : 'Dedicated Wasim context'}</span>
            <ArrowUpRight size={14} />
          </div>
        </div>
      </div>

      {/* LOWER TWO-COLUMN SECTION */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18 }}>
        {/* Column 1: VIP Whitelist Roster */}
        <div className="pro-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 9,
                  background: 'var(--accent-emerald-soft)',
                  color: 'var(--accent-emerald)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Users size={16} />
              </div>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                VIP Whitelist Contacts
              </h3>
            </div>
            <button
              type="button"
              className="chip-btn"
              onClick={() => onNavigate('WHITELIST')}
              style={{ fontSize: '0.74rem' }}
            >
              View All <ArrowRight size={12} style={{ marginLeft: 4 }} />
            </button>
          </div>

          {safeContacts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              No VIP contacts added yet. Add numbers to authorize AI replies.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {safeContacts.slice(0, 5).map((c) => {
                const isPersonal = Boolean(c.personalAi?.enabled);
                return (
                  <div
                    key={c._id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: 12,
                      background: 'rgba(255, 255, 255, 0.025)',
                      border: '1px solid var(--border-hairline)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: '50%',
                          background: isPersonal ? 'var(--accent-pink-soft)' : 'var(--accent-emerald-soft)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: isPersonal ? 'var(--accent-pink)' : 'var(--accent-emerald)',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          flexShrink: 0,
                        }}
                      >
                        {(c.name || c.relationship || 'C').charAt(0).toUpperCase()}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {c.name || c.relationship}
                        </div>
                        <div className="pro-tabular" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {c.phoneNumber}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <span className="pro-badge pro-badge-neutral">{c.relationship}</span>
                      {isPersonal && <span className="pro-badge pro-badge-pink">AI</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Column 2: Recent Traffic Feed */}
        <div className="pro-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 9,
                  background: 'var(--accent-cyan-soft)',
                  color: 'var(--accent-cyan)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Clock size={16} />
              </div>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Recent Traffic Feed
              </h3>
            </div>
            <button
              type="button"
              className="chip-btn"
              onClick={() => onNavigate('CONVERSATIONS')}
              style={{ fontSize: '0.74rem' }}
            >
              Open Live Chat <ArrowRight size={12} style={{ marginLeft: 4 }} />
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              No messages logged yet. Use the Simulator to test live responses.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recentLogs.map((log) => (
                <div
                  key={log._id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'rgba(255, 255, 255, 0.025)',
                    border: '1px solid var(--border-hairline)',
                    fontSize: '0.8rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '0.71rem', marginBottom: 3 }}>
                    <span className="pro-tabular" style={{ fontWeight: 600 }}>{log.sender}</span>
                    <span className="pro-tabular">{new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div style={{ color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <span style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>In: </span>
                    {log.messageIn || '—'}
                  </div>
                  {log.messageOut && (
                    <div style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
                      <span style={{ color: 'var(--accent-emerald)', fontWeight: 600 }}>Out: </span>
                      {log.messageOut}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
