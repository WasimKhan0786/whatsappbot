import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Activity,
  KeyRound,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Trash2,
  Power,
  Zap,
  Calendar,
  Cpu,
  Edit3,
  X,
} from 'lucide-react';

function formatNumber(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '0';
  return Number(n).toLocaleString('en-IN');
}

function formatCompact(n) {
  const num = Number(n) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

function formatDateInput(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toISOString().slice(0, 10);
  } catch {
    return '';
  }
}

function formatTimeAgo(iso) {
  if (!iso) return 'Never';
  const sec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

const CATEGORIES = ['All', 'AI Models', 'Search & Data', 'Voice & Media', 'Storage & DB', 'WhatsApp'];

const STATUS_STYLE = {
  VALID: { bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.38)', color: '#34d399', label: 'VALID' },
  INVALID: { bg: 'rgba(239, 68, 68, 0.14)', border: 'rgba(239, 68, 68, 0.38)', color: '#f87171', label: 'INVALID' },
  QUOTA_LIMIT: { bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.4)', color: '#fbbf24', label: 'QUOTA LIMIT' },
  NETWORK_ERR: { bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.32)', color: '#fcd34d', label: 'NET ERR' },
  INACTIVE: { bg: 'rgba(100, 116, 139, 0.16)', border: 'rgba(100, 116, 139, 0.3)', color: '#94a3b8', label: 'INACTIVE' },
  UNCHECKED: { bg: 'rgba(56, 189, 248, 0.12)', border: 'rgba(56, 189, 248, 0.3)', color: '#7dd3fc', label: 'UNCHECKED' },
};

export default function ApiTelemetryView({ onEnvUpdated }) {
  const [quota, setQuota] = useState(null);
  const [registry, setRegistry] = useState({ summary: {}, keys: [], catalogOptions: [] });
  const [loading, setLoading] = useState(true);
  const [checkingAll, setCheckingAll] = useState(false);
  const [checkingKeyId, setCheckingKeyId] = useState(null);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState(null);

  // Add / Replace Key modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [formEnvKey, setFormEnvKey] = useState('GEMINI_API_KEY');
  const [formValue, setFormValue] = useState('');
  const [formLabel, setFormLabel] = useState('');
  const [formExpiry, setFormExpiry] = useState('');
  const [formAppendPool, setFormAppendPool] = useState(true);
  const [formVerifyLive, setFormVerifyLive] = useState(true);
  const [formShowSecret, setFormShowSecret] = useState(false);
  const [savingKey, setSavingKey] = useState(false);

  // Inline expiry editing
  const [editingExpiryId, setEditingExpiryId] = useState(null);
  const [editingExpiryValue, setEditingExpiryValue] = useState('');

  const showToast = useCallback((text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const fetchAll = useCallback(async () => {
    try {
      const [qRes, kRes] = await Promise.all([fetch('/api/quota'), fetch('/api/keys')]);
      if (qRes.ok) {
        const qData = await qRes.json();
        if (qData.success) setQuota(qData.data);
      }
      if (kRes.ok) {
        const kData = await kRes.json();
        if (kData.success) setRegistry(kData.data);
      }
    } catch (err) {
      showToast(`Failed to load telemetry: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchAll();
    const timer = setInterval(fetchAll, 20000);
    return () => clearInterval(timer);
  }, [fetchAll]);

  const handleCheckAll = async () => {
    setCheckingAll(true);
    try {
      const res = await fetch('/api/keys/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkAll: true }),
      });
      const data = await res.json();
      if (data.success) {
        const validCount = (data.results || []).filter((r) => r.status === 'VALID').length;
        showToast(`Live check complete: ${validCount}/${data.checkedCount} keys valid.`, 'success');
        await fetchAll();
      } else {
        showToast(data.error || 'Check failed', 'error');
      }
    } catch (err) {
      showToast(`Check error: ${err.message}`, 'error');
    } finally {
      setCheckingAll(false);
    }
  };

  const handleCheckSingle = async (keyId) => {
    setCheckingKeyId(keyId);
    try {
      const res = await fetch('/api/keys/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyId }),
      });
      const data = await res.json();
      if (data.success && data.results?.[0]) {
        const r = data.results[0];
        showToast(`${keyId}: ${r.status}${r.latencyMs ? ` (${r.latencyMs}ms)` : ''}`, r.status === 'VALID' ? 'success' : 'error');
        await fetchAll();
      }
    } catch (err) {
      showToast(`Probe error: ${err.message}`, 'error');
    } finally {
      setCheckingKeyId(null);
    }
  };

  const handleToggleActive = async (item) => {
    try {
      const res = await fetch('/api/keys/meta', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyId: item.keyId,
          envKey: item.envKey,
          poolIndex: item.poolIndex,
          isActive: !item.isActive,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`${item.name} ${!item.isActive ? 'activated' : 'deactivated'}.`);
        await fetchAll();
      }
    } catch (err) {
      showToast(`Update failed: ${err.message}`, 'error');
    }
  };

  const handleSaveExpiry = async (item) => {
    try {
      const res = await fetch('/api/keys/meta', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyId: item.keyId,
          envKey: item.envKey,
          poolIndex: item.poolIndex,
          expiryDate: editingExpiryValue || null,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Expiry date updated for ${item.name}.`);
        setEditingExpiryId(null);
        await fetchAll();
      }
    } catch (err) {
      showToast(`Failed to save expiry: ${err.message}`, 'error');
    }
  };

  const handleRemovePoolKey = async (item) => {
    if (!window.confirm(`Remove ${item.name} from ${item.envKey} pool?`)) return;
    try {
      const res = await fetch('/api/keys/pool', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ envKey: item.envKey, poolIndex: item.poolIndex }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || 'Pool key removed.');
        await fetchAll();
        onEnvUpdated?.();
      } else {
        showToast(data.error || 'Delete failed', 'error');
      }
    } catch (err) {
      showToast(`Delete failed: ${err.message}`, 'error');
    }
  };

  const openAddModal = (presetEnvKey = 'GEMINI_API_KEY', presetLabel = '', presetExpiry = '') => {
    setFormEnvKey(presetEnvKey);
    setFormValue('');
    setFormLabel(presetLabel);
    setFormExpiry(formatDateInput(presetExpiry));
    setFormAppendPool(presetEnvKey.endsWith('_KEYS'));
    setFormVerifyLive(true);
    setFormShowSecret(false);
    setModalOpen(true);
  };

  const handleSubmitKey = async (e) => {
    e.preventDefault();
    if (!formValue.trim()) {
      showToast('Please paste an API key value.', 'error');
      return;
    }
    setSavingKey(true);
    try {
      const res = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          envKey: formEnvKey,
          value: formValue.trim(),
          label: formLabel.trim(),
          expiryDate: formExpiry || null,
          appendToPool: formAppendPool,
          activate: true,
          verifyLive: formVerifyLive,
        }),
      });
      const data = await res.json();
      if (data.success) {
        const probeStatus = data.data?.probe?.status;
        showToast(data.message || 'API key saved & activated!', probeStatus === 'INVALID' ? 'error' : 'success');
        setModalOpen(false);
        await fetchAll();
        onEnvUpdated?.();
      } else {
        showToast(data.error || 'Failed to save key', 'error');
      }
    } catch (err) {
      showToast(`Save error: ${err.message}`, 'error');
    } finally {
      setSavingKey(false);
    }
  };

  const filteredKeys = useMemo(() => {
    return (registry.keys || []).filter((k) => {
      if (category !== 'All' && k.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          k.name.toLowerCase().includes(q) ||
          k.envKey.toLowerCase().includes(q) ||
          (k.label || '').toLowerCase().includes(q) ||
          k.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [registry.keys, category, search]);

  const maxTrendReq = useMemo(() => {
    const arr = quota?.dailyTrend || [];
    return Math.max(1, ...arr.map((d) => d.requests || 0));
  }, [quota]);

  const reqPct = quota?.percentUsed ?? 0;
  const tokPct = quota?.tokens?.percentUsed ?? 0;
  const summary = registry.summary || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Toast Notification */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 9999,
            padding: '12px 18px',
            borderRadius: 12,
            background: toast.type === 'error' ? 'rgba(127, 29, 29, 0.96)' : 'rgba(6, 78, 59, 0.96)',
            border: `1px solid ${toast.type === 'error' ? 'rgba(248, 113, 113, 0.5)' : 'rgba(52, 211, 153, 0.5)'}`,
            color: '#f8fafc',
            fontSize: '0.84rem',
            fontWeight: 600,
            boxShadow: '0 14px 36px rgba(0,0,0,0.45)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          {toast.type === 'error' ? <AlertTriangle size={16} color="#fca5a5" /> : <CheckCircle2 size={16} color="#6ee7b7" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Hero Header */}
      <div
        className="card"
        style={{
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(15, 23, 42, 0.92) 60%, rgba(6, 182, 212, 0.08) 100%)',
          borderColor: 'rgba(16, 185, 129, 0.28)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 13,
              background: 'rgba(16, 185, 129, 0.18)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#34d399',
            }}
          >
            <Activity size={23} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.22rem', fontWeight: 800, color: '#f8fafc' }}>
              API Management & Telemetry
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: '#94a3b8' }}>
              Real-time Gemini token/request quota, live key health probes, expiry tracking & hot-reload key manager.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="chip-btn"
            onClick={handleCheckAll}
            disabled={checkingAll}
            style={{ fontSize: '0.78rem', padding: '7px 13px', borderColor: 'rgba(56, 189, 248, 0.35)', color: '#7dd3fc' }}
          >
            <Zap size={13} style={{ marginRight: 5 }} />
            {checkingAll ? 'Checking All...' : 'Check All Live'}
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openAddModal('GEMINI_API_KEY')}
            style={{ fontSize: '0.78rem', padding: '7px 14px', display: 'flex', alignItems: 'center', gap: 5 }}
          >
            <Plus size={14} />
            Add / Update Key
          </button>
        </div>
      </div>

      {/* SECTION 1: GEMINI REAL-TIME QUOTA & TOKEN TELEMETRY */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Sparkles size={19} color="#34d399" />
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#f8fafc' }}>
                Gemini API Real-Time Quota & Token Telemetry
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#94a3b8' }}>
                {quota?.activePoolCount || 0} active key{(quota?.activePoolCount || 0) === 1 ? '' : 's'} in pool • Model:{' '}
                <span style={{ color: '#38bdf8' }}>{quota?.activeModel || 'gemini-flash-lite-latest'}</span> • Latency:{' '}
                <span style={{ color: '#34d399' }}>{quota?.latencyMs ? `${quota.latencyMs}ms` : 'N/A'}</span>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className={`pro-badge ${
                quota?.healthTier === 'critical'
                  ? 'pro-badge-pink'
                  : quota?.healthTier === 'warning'
                    ? 'pro-badge-neutral'
                    : 'pro-badge-emerald'
              }`}
            >
              <Clock size={11} style={{ marginRight: 4 }} />
              Resets in {quota?.resetIn || '--'}
            </span>
            <button type="button" className="chip-btn" onClick={fetchAll} style={{ padding: '5px 9px' }} title="Refresh telemetry">
              <RefreshCw size={13} className={loading ? 'spinning' : ''} />
            </button>
          </div>
        </div>

        {/* 4 Telemetry Metric Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
            gap: 12,
          }}
        >
          <div style={{ padding: 14, borderRadius: 12, background: 'rgba(15, 23, 42, 0.7)', border: '1px solid rgba(52, 211, 153, 0.25)' }}>
            <div style={{ fontSize: '0.73rem', color: '#94a3b8', fontWeight: 600 }}>Tokens Used Today</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#34d399', marginTop: 4 }}>
              {formatCompact(quota?.tokens?.used ?? 0)}
            </div>
            <div style={{ fontSize: '0.71rem', color: '#64748b', marginTop: 4 }}>
              In: {formatCompact(quota?.tokens?.input ?? 0)} • Out: {formatCompact(quota?.tokens?.output ?? 0)}
            </div>
          </div>

          <div style={{ padding: 14, borderRadius: 12, background: 'rgba(15, 23, 42, 0.7)', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
            <div style={{ fontSize: '0.73rem', color: '#94a3b8', fontWeight: 600 }}>Tokens Remaining</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#38bdf8', marginTop: 4 }}>
              {formatCompact(quota?.tokens?.remaining ?? 0)}
            </div>
            <div style={{ fontSize: '0.71rem', color: '#64748b', marginTop: 4 }}>
              Limit: {formatCompact(quota?.tokens?.limit ?? 0)}/day ({quota?.tokens?.percentRemaining ?? 100}% left)
            </div>
          </div>

          <div style={{ padding: 14, borderRadius: 12, background: 'rgba(15, 23, 42, 0.7)', border: '1px solid rgba(168, 85, 247, 0.25)' }}>
            <div style={{ fontSize: '0.73rem', color: '#94a3b8', fontWeight: 600 }}>Requests Used / Limit</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#c084fc', marginTop: 4 }}>
              {formatNumber(quota?.usedToday ?? 0)} <span style={{ fontSize: '0.9rem', color: '#64748b' }}>/ {formatNumber(quota?.dailyLimit ?? 1500)}</span>
            </div>
            <div style={{ fontSize: '0.71rem', color: '#64748b', marginTop: 4 }}>
              {formatNumber(quota?.remainingToday ?? 0)} remaining • {quota?.rpmLimit ?? 15} RPM
            </div>
          </div>

          <div style={{ padding: 14, borderRadius: 12, background: 'rgba(15, 23, 42, 0.7)', border: '1px solid rgba(250, 204, 21, 0.22)' }}>
            <div style={{ fontSize: '0.73rem', color: '#94a3b8', fontWeight: 600 }}>Avg Tokens / Reply</div>
            <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#facc15', marginTop: 4 }}>
              {formatNumber(quota?.tokens?.avgPerRequest ?? 0)}
            </div>
            <div style={{ fontSize: '0.71rem', color: '#64748b', marginTop: 4 }}>
              TPM Cap: {formatCompact(quota?.tpmLimit ?? 250000)} • All-time: {formatNumber(quota?.stats?.totalAllTime ?? 0)}
            </div>
          </div>
        </div>

        {/* Dual Progress Bars + 7-Day Trend */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: 5 }}>
                <span style={{ color: '#cbd5e1', fontWeight: 600 }}>Daily Token Budget</span>
                <span style={{ color: '#34d399', fontWeight: 700 }}>{tokPct}% used</span>
              </div>
              <div style={{ height: 9, borderRadius: 99, background: 'rgba(30, 41, 59, 0.9)', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.min(100, Math.max(tokPct > 0 ? 2 : 0, tokPct))}%`,
                    background: tokPct > 85 ? 'linear-gradient(90deg,#ef4444,#f97316)' : 'linear-gradient(90deg,#10b981,#06b6d4)',
                    borderRadius: 99,
                    transition: 'width 0.5s ease',
                  }}
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: 5 }}>
                <span style={{ color: '#cbd5e1', fontWeight: 600 }}>Daily Request Quota</span>
                <span style={{ color: '#c084fc', fontWeight: 700 }}>{reqPct}% used</span>
              </div>
              <div style={{ height: 9, borderRadius: 99, background: 'rgba(30, 41, 59, 0.9)', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.min(100, Math.max(reqPct > 0 ? 2 : 0, reqPct))}%`,
                    background: reqPct > 85 ? 'linear-gradient(90deg,#ef4444,#f97316)' : 'linear-gradient(90deg,#a855f7,#38bdf8)',
                    borderRadius: 99,
                    transition: 'width 0.5s ease',
                  }}
                />
              </div>
            </div>

            <div style={{ fontSize: '0.71rem', color: '#64748b' }}>
              * Token usage is estimated from real MongoDB processed messages (~4 chars/token + system prompt overhead) and scaled by your active Gemini pool ({quota?.activePoolCount || 1}×).
            </div>
          </div>

          {/* 7-Day Real Usage Bar Chart */}
          <div style={{ padding: 12, borderRadius: 12, background: 'rgba(9, 13, 22, 0.65)', border: '1px solid rgba(148, 163, 184, 0.14)' }}>
            <div style={{ fontSize: '0.74rem', color: '#94a3b8', fontWeight: 600, marginBottom: 10 }}>
              7-Day Gemini Request Trend (Live Logs)
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, height: 84 }}>
              {(quota?.dailyTrend || []).map((d) => {
                const h = Math.max(6, Math.round(((d.requests || 0) / maxTrendReq) * 68));
                return (
                  <div key={d.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <span style={{ fontSize: '0.65rem', color: '#94a3b8' }}>{d.requests}</span>
                    <div
                      title={`${d.label}: ${d.requests} reqs (~${formatCompact(d.tokens)} tokens)`}
                      style={{
                        width: '100%',
                        maxWidth: 32,
                        height: `${h}px`,
                        borderRadius: '6px 6px 2px 2px',
                        background: d.requests > 0 ? 'linear-gradient(180deg,#34d399,#059669)' : 'rgba(51, 65, 85, 0.45)',
                        transition: 'height 0.4s ease',
                      }}
                    />
                    <span style={{ fontSize: '0.62rem', color: '#64748b', whiteSpace: 'nowrap' }}>{d.label.split(' ')[0]}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: INTERACTIVE API KEY MANAGER */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <KeyRound size={19} color="#38bdf8" />
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#f8fafc' }}>
                Interactive API Key Manager
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#94a3b8' }}>
                View active/inactive keys (masked), verify live token validity, track expiry dates & hot-reload new keys.
              </p>
            </div>
          </div>

          {/* Summary Badges */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: '0.72rem' }}>
            <span style={{ padding: '4px 10px', borderRadius: 99, background: 'rgba(15,23,42,0.8)', border: '1px solid rgba(148,163,184,0.2)', color: '#cbd5e1' }}>
              Total: <b>{summary.total ?? 0}</b>
            </span>
            <span style={{ padding: '4px 10px', borderRadius: 99, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)', color: '#34d399' }}>
              Valid: <b>{summary.valid ?? 0}</b>
            </span>
            <span style={{ padding: '4px 10px', borderRadius: 99, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#f87171' }}>
              Invalid: <b>{summary.invalid ?? 0}</b>
            </span>
            <span style={{ padding: '4px 10px', borderRadius: 99, background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.35)', color: '#fbbf24' }}>
              Expiring/Expired: <b>{(summary.expiringSoon ?? 0) + (summary.expired ?? 0)}</b>
            </span>
          </div>
        </div>

        {/* Filters Row */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className="chip-btn"
                onClick={() => setCategory(cat)}
                style={{
                  fontSize: '0.73rem',
                  padding: '5px 11px',
                  background: category === cat ? 'rgba(16, 185, 129, 0.2)' : undefined,
                  borderColor: category === cat ? 'rgba(16, 185, 129, 0.5)' : undefined,
                  color: category === cat ? '#34d399' : undefined,
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          <div style={{ position: 'relative', minWidth: 210, flex: '0 1 260px' }}>
            <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Search key or provider..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                padding: '7px 10px 7px 32px',
                borderRadius: 9,
                border: '1px solid rgba(148, 163, 184, 0.2)',
                background: 'rgba(9, 13, 22, 0.75)',
                color: '#f8fafc',
                fontSize: '0.78rem',
              }}
            />
          </div>
        </div>

        {/* Keys Table (Responsive scroll wrapper) */}
        <div style={{ overflowX: 'auto', borderRadius: 12, border: '1px solid rgba(148, 163, 184, 0.14)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760, fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ background: 'rgba(15, 23, 42, 0.9)', color: '#94a3b8', textAlign: 'left' }}>
                <th style={{ padding: '11px 12px', fontWeight: 600 }}>Provider / Key</th>
                <th style={{ padding: '11px 12px', fontWeight: 600 }}>Masked Value</th>
                <th style={{ padding: '11px 12px', fontWeight: 600 }}>Validity Status</th>
                <th style={{ padding: '11px 12px', fontWeight: 600 }}>Expiry Date</th>
                <th style={{ padding: '11px 12px', fontWeight: 600 }}>Last Check</th>
                <th style={{ padding: '11px 12px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredKeys.map((item) => {
                const st = STATUS_STYLE[item.lastStatus] || STATUS_STYLE.UNCHECKED;
                const isChecking = checkingKeyId === item.keyId;
                return (
                  <tr
                    key={item.keyId}
                    style={{
                      borderTop: '1px solid rgba(148, 163, 184, 0.1)',
                      background: item.isActive ? 'rgba(15, 23, 42, 0.35)' : 'rgba(15, 23, 42, 0.15)',
                      opacity: item.isActive ? 1 : 0.72,
                    }}
                  >
                    <td style={{ padding: '11px 12px' }}>
                      <div style={{ fontWeight: 700, color: '#f1f5f9' }}>{item.name}</div>
                      <div style={{ fontSize: '0.7rem', color: '#64748b', display: 'flex', gap: 6, alignItems: 'center', marginTop: 2 }}>
                        <code style={{ color: '#94a3b8' }}>{item.envKey}</code>
                        <span style={{ color: '#475569' }}>•</span>
                        <span>{item.category}</span>
                        {item.label && <span style={{ color: '#38bdf8' }}>({item.label})</span>}
                      </div>
                    </td>

                    <td style={{ padding: '11px 12px' }}>
                      <code
                        style={{
                          padding: '3px 7px',
                          borderRadius: 6,
                          background: 'rgba(2, 6, 23, 0.75)',
                          color: item.configured ? '#cbd5e1' : '#64748b',
                          fontSize: '0.74rem',
                        }}
                      >
                        {item.maskedKey}
                      </code>
                    </td>

                    <td style={{ padding: '11px 12px' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '3px 9px',
                          borderRadius: 99,
                          background: st.bg,
                          border: `1px solid ${st.border}`,
                          color: st.color,
                          fontSize: '0.7rem',
                          fontWeight: 700,
                        }}
                      >
                        {item.lastStatus === 'VALID' ? (
                          <CheckCircle2 size={11} />
                        ) : item.lastStatus === 'INVALID' ? (
                          <XCircle size={11} />
                        ) : (
                          <AlertTriangle size={11} />
                        )}
                        {st.label}
                      </span>
                      {item.lastLatencyMs ? (
                        <span style={{ marginLeft: 6, fontSize: '0.68rem', color: '#64748b' }}>{item.lastLatencyMs}ms</span>
                      ) : null}
                    </td>

                    <td style={{ padding: '11px 12px' }}>
                      {editingExpiryId === item.keyId ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <input
                            type="date"
                            value={editingExpiryValue}
                            onChange={(e) => setEditingExpiryValue(e.target.value)}
                            style={{
                              padding: '3px 6px',
                              borderRadius: 6,
                              border: '1px solid rgba(56,189,248,0.45)',
                              background: '#0f172a',
                              color: '#f8fafc',
                              fontSize: '0.72rem',
                            }}
                          />
                          <button type="button" className="chip-btn" onClick={() => handleSaveExpiry(item)} style={{ padding: '3px 7px', fontSize: '0.7rem' }}>
                            Save
                          </button>
                          <button type="button" className="chip-btn" onClick={() => setEditingExpiryId(null)} style={{ padding: '3px 6px', fontSize: '0.7rem' }}>
                            <X size={11} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingExpiryId(item.keyId);
                            setEditingExpiryValue(formatDateInput(item.expiryDate));
                          }}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: '0.74rem',
                            color:
                              item.expiryState === 'EXPIRED'
                                ? '#f87171'
                                : item.expiryState === 'EXPIRING_SOON'
                                  ? '#fbbf24'
                                  : '#94a3b8',
                          }}
                          title="Click to set/edit expiry date"
                        >
                          <Calendar size={12} />
                          {item.expiryDate
                            ? item.expiryState === 'EXPIRED'
                              ? `Expired (${formatDateInput(item.expiryDate)})`
                              : `${formatDateInput(item.expiryDate)} (${item.daysUntilExpiry}d)`
                            : 'Set expiry'}
                        </button>
                      )}
                    </td>

                    <td style={{ padding: '11px 12px', fontSize: '0.72rem', color: '#64748b' }}>
                      <div>{formatTimeAgo(item.lastCheckedAt)}</div>
                      {item.lastHttpCode ? <div style={{ color: '#475569' }}>HTTP {item.lastHttpCode}</div> : null}
                    </td>

                    <td style={{ padding: '11px 12px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        {item.canProbe && item.configured && (
                          <button
                            type="button"
                            className="chip-btn"
                            disabled={isChecking}
                            onClick={() => handleCheckSingle(item.keyId)}
                            style={{ padding: '4px 8px', fontSize: '0.7rem' }}
                            title="Run live ping test"
                          >
                            <Zap size={12} color="#38bdf8" />
                            {isChecking ? '...' : ''}
                          </button>
                        )}
                        <button
                          type="button"
                          className="chip-btn"
                          onClick={() => handleToggleActive(item)}
                          disabled={!item.configured}
                          style={{
                            padding: '4px 8px',
                            borderColor: item.isActive ? 'rgba(16,185,129,0.4)' : 'rgba(148,163,184,0.2)',
                          }}
                          title={item.isActive ? 'Deactivate key' : 'Activate key'}
                        >
                          <Power size={12} color={item.isActive ? '#34d399' : '#64748b'} />
                        </button>
                        <button
                          type="button"
                          className="chip-btn"
                          onClick={() => openAddModal(item.envKey, item.label, item.expiryDate)}
                          style={{ padding: '4px 8px' }}
                          title="Replace / update key"
                        >
                          <Edit3 size={12} color="#cbd5e1" />
                        </button>
                        {item.isPoolItem && (
                          <button
                            type="button"
                            className="chip-btn"
                            onClick={() => handleRemovePoolKey(item)}
                            style={{ padding: '4px 8px', borderColor: 'rgba(239,68,68,0.3)' }}
                            title="Remove from pool"
                          >
                            <Trash2 size={12} color="#f87171" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredKeys.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ padding: 28, textAlign: 'center', color: '#64748b' }}>
                    No API keys match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD / UPDATE KEY MODAL */}
      {modalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9998,
            background: 'rgba(2, 6, 23, 0.78)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmitKey}
            className="card"
            style={{
              width: '100%',
              maxWidth: 480,
              background: '#0b1120',
              border: '1px solid rgba(52, 211, 153, 0.3)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Cpu size={18} color="#34d399" />
                <h3 style={{ margin: 0, fontSize: '1.02rem', color: '#f8fafc' }}>Add / Update API Key</h3>
              </div>
              <button type="button" className="chip-btn" onClick={() => setModalOpen(false)} style={{ padding: 5 }}>
                <X size={14} />
              </button>
            </div>

            <label style={{ fontSize: '0.78rem', color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: 5 }}>
              Provider / Environment Variable
              <select
                value={formEnvKey}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormEnvKey(val);
                  setFormAppendPool(val.endsWith('_KEYS'));
                }}
                style={{
                  padding: '9px 10px',
                  borderRadius: 9,
                  border: '1px solid rgba(148,163,184,0.25)',
                  background: '#0f172a',
                  color: '#f8fafc',
                }}
              >
                {(registry.catalogOptions || []).map((opt) => (
                  <option key={opt.envKey} value={opt.envKey}>
                    {opt.name} ({opt.envKey})
                  </option>
                ))}
              </select>
            </label>

            <label style={{ fontSize: '0.78rem', color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: 5 }}>
              API Key / Token Value
              <div style={{ position: 'relative' }}>
                <input
                  type={formShowSecret ? 'text' : 'password'}
                  value={formValue}
                  onChange={(e) => setFormValue(e.target.value)}
                  placeholder="Paste your new API key here..."
                  required
                  style={{
                    width: '100%',
                    padding: '9px 38px 9px 10px',
                    borderRadius: 9,
                    border: '1px solid rgba(148,163,184,0.25)',
                    background: '#0f172a',
                    color: '#f8fafc',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setFormShowSecret((s) => !s)}
                  style={{
                    position: 'absolute',
                    right: 8,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                  }}
                >
                  {formShowSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={{ fontSize: '0.78rem', color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: 5 }}>
                Custom Label (optional)
                <input
                  type="text"
                  value={formLabel}
                  onChange={(e) => setFormLabel(e.target.value)}
                  placeholder="e.g. Prod Key 2"
                  style={{
                    padding: '8px 10px',
                    borderRadius: 9,
                    border: '1px solid rgba(148,163,184,0.25)',
                    background: '#0f172a',
                    color: '#f8fafc',
                  }}
                />
              </label>

              <label style={{ fontSize: '0.78rem', color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: 5 }}>
                Expiry Date (optional)
                <input
                  type="date"
                  value={formExpiry}
                  onChange={(e) => setFormExpiry(e.target.value)}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 9,
                    border: '1px solid rgba(148,163,184,0.25)',
                    background: '#0f172a',
                    color: '#f8fafc',
                  }}
                />
              </label>
            </div>

            {formEnvKey.endsWith('_KEYS') && (
              <label style={{ fontSize: '0.78rem', color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: 8 }}>
                <input type="checkbox" checked={formAppendPool} onChange={(e) => setFormAppendPool(e.target.checked)} />
                Append to rotation pool (instead of overwriting)
              </label>
            )}

            <label style={{ fontSize: '0.78rem', color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" checked={formVerifyLive} onChange={(e) => setFormVerifyLive(e.target.checked)} />
              Verify token live before activating
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button type="button" className="chip-btn" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingKey}>
                {savingKey ? 'Saving & Verifying...' : 'Save & Activate'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
