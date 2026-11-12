import React, { useState, useEffect } from 'react';
import {
  Activity,
  QrCode,
  Sparkles,
  Users,
  HeartHandshake,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowRight,
  Shield,
  Zap,
  TrendingUp,
  Cpu,
  RefreshCw,
} from 'lucide-react';

export default function DashboardView({
  settings,
  stats,
  contacts,
  logs,
  serverOnline = true,
  onNavigate,
  onOpenSimulator,
  onOpenEnvModal,
  onRefresh,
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

  // Fetch WhatsApp Web connection status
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Hero Welcome & Quick Status */}
      <div
        className="card"
        style={{
          background: 'linear-gradient(135deg, rgba(37, 211, 102, 0.08) 0%, rgba(15, 23, 42, 0.8) 100%)',
          borderColor: 'rgba(37, 211, 102, 0.25)',
          padding: '20px 24px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <span
                style={{
                  display: 'inline-block',
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  background: serverOnline ? '#25D366' : '#f87171',
                  boxShadow: serverOnline ? '0 0 10px #25D366' : '0 0 10px #f87171',
                }}
              />
              <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#f8fafc' }}>
                WhatsApp AI Studio
              </h2>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 12,
                  background: 'rgba(37, 211, 102, 0.2)',
                  color: '#25D366',
                  border: '1px solid rgba(37, 211, 102, 0.3)',
                }}
              >
                PRO v2.0
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '0.86rem', color: '#94a3b8' }}>
              Autonomous WhatsApp conversational engine powered by Google Gemini, Baileys WebSocket, and MongoDB Atlas.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onOpenSimulator}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', padding: '8px 16px' }}
            >
              <Zap size={15} />
              Open Simulator
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={onOpenEnvModal}
              style={{ fontSize: '0.84rem', padding: '8px 14px' }}
            >
              <Cpu size={15} style={{ marginRight: 6 }} />
              API Keys
            </button>
          </div>
        </div>
      </div>

      {/* CORE 6 KPI METRIC CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
        {/* Card 1: WhatsApp Connection Status */}
        <div
          className="card"
          onClick={() => onNavigate('SETTINGS')}
          style={{ cursor: 'pointer', transition: 'all 0.2s ease', padding: 18 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 600 }}>WhatsApp Socket</span>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: webStatus.isConnected ? 'rgba(37, 211, 102, 0.15)' : 'rgba(234, 179, 8, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: webStatus.isConnected ? '#25D366' : '#facc15',
              }}
            >
              <QrCode size={18} />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                display: 'inline-block',
                width: 8,
                height: 8,
                borderRadius: 4,
                background: webStatus.isConnected ? '#25D366' : '#facc15',
                boxShadow: webStatus.isConnected ? '0 0 8px #25D366' : '0 0 8px #facc15',
              }}
            />
            <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#f8fafc' }}>
              {webStatus.isConnected ? 'Connected' : 'QR Scan Ready'}
            </span>
          </div>

          <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 6 }}>
            {webStatus.phoneNumber ? `Linked: ${webStatus.phoneNumber}` : 'Click to scan WhatsApp QR code'}
          </div>
        </div>

        {/* Card 2: Gemini AI Status */}
        <div
          className="card"
          onClick={onOpenEnvModal}
          style={{ cursor: 'pointer', transition: 'all 0.2s ease', padding: 18 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 600 }}>Gemini AI Engine</span>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: 'rgba(56, 189, 248, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#38bdf8',
              }}
            >
              <Sparkles size={18} />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                display: 'inline-block',
                width: 8,
                height: 8,
                borderRadius: 4,
                background: '#38bdf8',
                boxShadow: '0 0 8px #38bdf8',
              }}
            />
            <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#f8fafc' }}>
              Online (Active)
            </span>
          </div>

          <div style={{ fontSize: '0.74rem', color: '#38bdf8', marginTop: 6 }}>
            Multi-Model Router • Gemini 3.8 Flash
          </div>
        </div>

        {/* Card 3: Total Conversations */}
        <div
          className="card"
          onClick={() => onNavigate('CONVERSATIONS')}
          style={{ cursor: 'pointer', transition: 'all 0.2s ease', padding: 18 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 600 }}>Total Traffic</span>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: 'rgba(168, 85, 247, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#a855f7',
              }}
            >
              <MessageSquare size={18} />
            </div>
          </div>

          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#f8fafc' }}>
            {safeStats.totalProcessed || 0}
          </div>

          <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>
            {safeStats.sentReplies || 0} automated replies dispatched
          </div>
        </div>

        {/* Card 4: Active VIP Contacts */}
        <div
          className="card"
          onClick={() => onNavigate('WHITELIST')}
          style={{ cursor: 'pointer', transition: 'all 0.2s ease', padding: 18 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 600 }}>Active Contacts</span>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: 'rgba(37, 211, 102, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#25D366',
              }}
            >
              <Users size={18} />
            </div>
          </div>

          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#25D366' }}>
            {safeContacts.length}
          </div>

          <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>
            Authorized in VIP Whitelist filter
          </div>
        </div>

        {/* Card 5: VIP Whitelist Overview */}
        <div
          className="card"
          onClick={() => onNavigate('WHITELIST')}
          style={{ cursor: 'pointer', transition: 'all 0.2s ease', padding: 18 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 600 }}>VIP Whitelist</span>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: 'rgba(34, 197, 94, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#22c55e',
              }}
            >
              <Shield size={18} />
            </div>
          </div>

          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#f8fafc' }}>
            {safeSettings.autoReplyAll ? 'All (Public)' : 'Strict VIP'}
          </div>

          <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>
            {safeSettings.autoReplyAll ? 'Auto-Reply All is active' : 'Strict whitelist filter active'}
          </div>
        </div>

        {/* Card 6: Personal Conversation AI Status */}
        <div
          className="card"
          onClick={() => onNavigate('PERSONAL_AI')}
          style={{
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            padding: 18,
            borderColor: totalPersonalAiActive > 0 ? 'rgba(236, 72, 153, 0.3)' : undefined,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 600 }}>Personal AI</span>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                background: 'rgba(236, 72, 153, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ec4899',
              }}
            >
              <HeartHandshake size={18} />
            </div>
          </div>

          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#ec4899' }}>
            {totalPersonalAiActive} Active
          </div>

          <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 4 }}>
            {totalTakeoverActive > 0 ? `🖐️ ${totalTakeoverActive} Human Takeover` : 'Dedicated Wasim persona & context'}
          </div>
        </div>
      </div>

      {/* TWO COLUMN LOWER SECTION: VIP Whitelist Overview & Real-time Live Activity */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        {/* Column 1: VIP Whitelist Quick Summary */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={18} color="#25D366" />
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 600, color: '#f8fafc' }}>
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
            <div style={{ textAlign: 'center', padding: 24, color: '#64748b', fontSize: '0.84rem' }}>
              No VIP contacts added yet. Add numbers to authorize AI replies.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {safeContacts.slice(0, 5).map((c) => (
                <div
                  key={c._id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid rgba(255, 255, 255, 0.05)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 16,
                        background: c.personalAi?.enabled ? 'rgba(236, 72, 153, 0.2)' : 'rgba(37, 211, 102, 0.15)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: c.personalAi?.enabled ? '#ec4899' : '#25D366',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                      }}
                    >
                      {(c.name || c.relationship || 'C').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.84rem', color: '#f8fafc' }}>
                        {c.name || c.relationship}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{c.phoneNumber}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: 6, background: 'rgba(255, 255, 255, 0.08)', color: '#94a3b8' }}>
                      {c.relationship}
                    </span>
                    {c.personalAi?.enabled && (
                      <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: 6, background: 'rgba(236, 72, 153, 0.2)', color: '#ec4899', fontWeight: 600 }}>
                        💖 AI
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Column 2: Real-time Message Stream Preview */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={18} color="#38bdf8" />
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 600, color: '#f8fafc' }}>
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
            <div style={{ textAlign: 'center', padding: 24, color: '#64748b', fontSize: '0.84rem' }}>
              No messages logged yet. Use the Simulator to test live responses.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recentLogs.map((log) => (
                <div
                  key={log._id}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid rgba(255, 255, 255, 0.05)',
                    fontSize: '0.8rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.7rem', marginBottom: 2 }}>
                    <span>{log.sender}</span>
                    <span>{new Date(log.createdAt).toLocaleTimeString()}</span>
                  </div>
                  <div style={{ color: '#cbd5e1', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <span style={{ color: '#38bdf8', fontWeight: 600 }}>In: </span>
                    {log.messageIn || '—'}
                  </div>
                  {log.messageOut && (
                    <div style={{ color: '#86efac', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
                      <span style={{ color: '#25D366', fontWeight: 600 }}>Out: </span>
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

