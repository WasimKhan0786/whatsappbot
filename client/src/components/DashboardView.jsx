import React, { useState, useEffect, useId, useMemo } from 'react';
import {
  Sparkles,
  Users,
  HeartHandshake,
  MessageSquare,
  Clock,
  ArrowRight,
  ArrowUpRight,
  ShieldCheck,
  Zap,
  Cpu,
  FlaskConical,
  MessagesSquare,
} from 'lucide-react';
import ToggleSwitch from './ToggleSwitch';

function MiniSparkline({ data = [], color = 'var(--accent-emerald)', height = 52 }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `spark-grad-${uid}`;

  const { linePath, areaPath } = useMemo(() => {
    const pts = data.length >= 2 ? data : [4, 7, 5, 9, 8, 12, 11, 14];
    const w = 140;
    const h = height;
    const pad = 5;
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
    return { linePath: d, areaPath: `${d} L ${w} ${h} L 0 ${h} Z` };
  }, [data, height]);

  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: 'auto 0 0 auto', width: '56%', height, pointerEvents: 'none', opacity: 0.78 }}>
      <svg viewBox={`0 0 140 ${height}`} preserveAspectRatio="none" style={{ width: '100%', height: '100%', display: 'block' }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

/**
 * Streamlined, minimalist primary Dashboard.
 * Focuses exclusively on real-time status indicators, live KPI overview,
 * one-tap quick routing controls, and concise live traffic.
 * All deep module settings live inside secondary tabs (Settings / Whitelist / Personal AI).
 */
export default function DashboardView({
  settings,
  stats,
  contacts,
  logs,
  serverOnline = true,
  updating = false,
  onNavigate,
  onOpenSimulator,
  onOpenEnvModal,
  onToggleStrictWhitelist,
  onTogglePersonalAiMode,
  onToggleAutoReplyAll,
  onToggleGroupAutoReply,
}) {
  const safeStats = stats || {};
  const safeSettings = settings || {};
  const safeContacts = Array.isArray(contacts) ? contacts : [];
  const safeLogs = Array.isArray(logs) ? logs : [];

  const [webStatus, setWebStatus] = useState({
    isConnected: false,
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
            phoneNumber: data.phoneNumber || null,
          });
        }
      } catch (_) {}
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

  const trafficSeries = useMemo(() => {
    if (safeLogs.length < 2) return [3, 5, 4, 8, 7, 11, 10, 14];
    const buckets = new Array(8).fill(0);
    safeLogs.forEach((_, idx) => {
      buckets[idx % 8] += 1;
    });
    return buckets.reverse().map((v, i) => v + (i % 2));
  }, [safeLogs]);

  const replyRate = Math.min(
    100,
    Math.round(((safeStats.processed || safeStats.sentReplies || 0) / Math.max(1, safeStats.total || safeStats.totalProcessed || 1)) * 100)
  );

  const activeModeLabel = safeSettings.personalAiOnlyMode
    ? 'Personal AI Only'
    : safeSettings.strictWhitelistMode
    ? 'Strict Whitelist'
    : safeSettings.autoReplyAll
    ? 'Auto-Reply All'
    : 'Standard';

  const activeModeColor = safeSettings.personalAiOnlyMode
    ? 'var(--accent-pink)'
    : safeSettings.strictWhitelistMode
    ? 'var(--accent-emerald)'
    : safeSettings.autoReplyAll
    ? 'var(--accent-cyan)'
    : 'var(--text-secondary)';

  return (
    <div className="pro-animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* BAND 1: Minimalist Hero Status Strip */}
      <section className="pro-hero-banner" style={{ padding: '22px 26px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <div className="neural-orb-stage" aria-hidden="true">
              <span className="neural-orb-ring" />
              <span className="neural-orb-ring neural-orb-ring-inner" />
              <span className="neural-orb-ping" />
              <span className="neural-orb-core" />
            </div>

            <div>
              <h2 style={{ margin: 0, fontSize: '1.42rem', fontWeight: 800, letterSpacing: '-0.025em', color: 'var(--text-primary)' }}>
                WhatsApp AI Studio
              </h2>

              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                <span className="dash-status-pill">
                  <span className="dash-status-dot" style={{ background: serverOnline ? 'var(--accent-emerald)' : '#f87171', boxShadow: serverOnline ? '0 0 8px var(--accent-emerald)' : '0 0 8px #f87171' }} />
                  {serverOnline ? 'Engine Online' : 'Offline'}
                </span>
                <span className="dash-status-pill" onClick={() => onNavigate('SETTINGS')} style={{ cursor: 'pointer' }}>
                  <span className="dash-status-dot" style={{ background: webStatus.isConnected ? 'var(--accent-emerald)' : 'var(--accent-amber)' }} />
                  {webStatus.isConnected ? (webStatus.phoneNumber ? `WhatsApp · ${webStatus.phoneNumber}` : 'WhatsApp Linked') : 'Scan QR'}
                </span>
                <span className="dash-status-pill">
                  <span className="dash-status-dot" style={{ background: 'var(--accent-cyan)' }} />
                  Gemini Ready
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('PERSONA_TESTER')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', padding: '9px 16px' }}
            >
              <FlaskConical size={15} />
              Test Replies
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={onOpenSimulator}
              style={{ fontSize: '0.82rem', padding: '9px 13px' }}
            >
              <Zap size={14} style={{ marginRight: 5 }} />
              Simulator
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={onOpenEnvModal}
              style={{ fontSize: '0.82rem', padding: '9px 13px' }}
            >
              <Cpu size={14} style={{ marginRight: 5 }} />
              API Keys
            </button>
          </div>
        </div>
      </section>

      {/* BAND 2: Clean 4-Card KPI Row */}
      <div className="dash-kpi-grid">
        <div
          role="button"
          tabIndex={0}
          className="pro-card pro-card-interactive"
          onClick={() => onNavigate('CONVERSATIONS')}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('CONVERSATIONS')}
        >
          <MiniSparkline data={trafficSeries} color="#a855f7" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Messages</span>
            <MessageSquare size={15} color="var(--accent-violet)" />
          </div>
          <div className="pro-kpi-value">{safeStats.total ?? safeStats.totalProcessed ?? 0}</div>
          <div className="pro-tabular" style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 10 }}>
            {replyRate}% replied
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          className="pro-card pro-card-interactive"
          onClick={() => onNavigate('WHITELIST')}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('WHITELIST')}
        >
          <MiniSparkline data={[2, 3, 4, 4, 5, 6, Math.max(2, safeContacts.length)]} color="#25d366" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>VIP Contacts</span>
            <Users size={15} color="var(--accent-emerald)" />
          </div>
          <div className="pro-kpi-value" style={{ color: 'var(--accent-emerald)' }}>{safeContacts.length}</div>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 10 }}>
            Authorized numbers
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          className="pro-card pro-card-interactive"
          onClick={() => onNavigate('PERSONAL_AI')}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('PERSONAL_AI')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Personal AI</span>
            <HeartHandshake size={15} color="var(--accent-pink)" />
          </div>
          <div className="pro-kpi-value" style={{ color: 'var(--accent-pink)' }}>{totalPersonalAiActive}</div>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 10 }}>
            {totalTakeoverActive > 0 ? `${totalTakeoverActive} paused (takeover)` : 'Dedicated personas'}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          className="pro-card pro-card-interactive"
          onClick={() => onNavigate('SETTINGS')}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('SETTINGS')}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Active Mode</span>
            <ArrowUpRight size={15} color="var(--text-muted)" />
          </div>
          <div className="pro-kpi-value" style={{ fontSize: '1.3rem', color: activeModeColor, marginTop: 4 }}>
            {activeModeLabel}
          </div>
          <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 12 }}>
            Manage in Settings
          </div>
        </div>
      </div>

      {/* BAND 3: One-Tap Quick Controls */}
      <div className="pro-card" style={{ padding: '18px 20px' }}>
        <div style={{ fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 12 }}>
          One-Tap Routing Controls
        </div>
        <div className="dash-mode-grid">
          <div className="dash-quick-tile">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <ShieldCheck size={17} color={safeSettings.strictWhitelistMode ? 'var(--accent-emerald)' : 'var(--text-muted)'} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>Strict Whitelist</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Drop non-VIP</div>
              </div>
            </div>
            <ToggleSwitch
              size="sm"
              checked={Boolean(safeSettings.strictWhitelistMode)}
              disabled={updating}
              accent="emerald"
              label="Strict Whitelist Mode"
              onChange={() => onToggleStrictWhitelist?.()}
            />
          </div>

          <div className="dash-quick-tile">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <HeartHandshake size={17} color={safeSettings.personalAiOnlyMode ? 'var(--accent-pink)' : 'var(--text-muted)'} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>Personal AI</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Persona only</div>
              </div>
            </div>
            <ToggleSwitch
              size="sm"
              checked={Boolean(safeSettings.personalAiOnlyMode)}
              disabled={updating}
              accent="pink"
              label="Personal AI Mode"
              onChange={() => onTogglePersonalAiMode?.()}
            />
          </div>

          <div className="dash-quick-tile">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <Sparkles size={17} color={safeSettings.autoReplyAll ? 'var(--accent-cyan)' : 'var(--text-muted)'} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>Auto-Reply All</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Dynamic AI</div>
              </div>
            </div>
            <ToggleSwitch
              size="sm"
              checked={Boolean(safeSettings.autoReplyAll)}
              disabled={updating}
              accent="cyan"
              label="Auto-Reply All"
              onChange={() => onToggleAutoReplyAll?.()}
            />
          </div>

          <div className="dash-quick-tile">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <MessagesSquare size={17} color={safeSettings.groupAutoReplyEnabled ? 'var(--accent-cyan)' : 'var(--text-muted)'} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)' }}>Groups</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Group replies</div>
              </div>
            </div>
            <ToggleSwitch
              size="sm"
              checked={Boolean(safeSettings.groupAutoReplyEnabled)}
              disabled={updating}
              accent="cyan"
              label="Group Auto-Reply"
              onChange={() => onToggleGroupAutoReply?.()}
            />
          </div>
        </div>
      </div>

      {/* BAND 4: Clean Live Traffic Overview */}
      <div className="pro-card" style={{ padding: '18px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={16} color="var(--accent-cyan)" />
            <h3 style={{ margin: 0, fontSize: '0.94rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Live Traffic Overview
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
          <div style={{ textAlign: 'center', padding: '28px 12px', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
            No traffic yet. Use <strong>Test Replies</strong> or <strong>Simulator</strong> to preview live AI responses.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {recentLogs.map((log) => (
              <div
                key={log._id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(120px, 160px) 1fr auto',
                  alignItems: 'center',
                  gap: 14,
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'rgba(255, 255, 255, 0.022)',
                  border: '1px solid var(--border-hairline)',
                  fontSize: '0.81rem',
                }}
              >
                <span className="pro-tabular" style={{ fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {log.sender}
                </span>
                <span style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {log.messageOut || log.messageIn || '—'}
                </span>
                <span className="pro-tabular" style={{ fontSize: '0.71rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
