import React, { useState, useEffect } from 'react';
import {
  Clock,
  Keyboard,
  CalendarDays,
  Sparkles,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import ToggleSwitch from './ToggleSwitch';

const DAY_LABELS = [
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
  { id: 0, label: 'Sun' },
];

const DEFAULT_CONFIG = {
  enabled: true,
  delayTiers: { shortMs: 3000, standardMs: 5000, complexMs: 15000, jitterPercent: 12 },
  typingSimulation: { enabled: true, minWpm: 45, maxWpm: 60, refreshIntervalMs: 6000 },
  schedule: {
    enabled: false,
    timezone: 'Asia/Kolkata',
    activeDays: [0, 1, 2, 3, 4, 5, 6],
    startTime: '09:00',
    endTime: '21:00',
    offHoursAction: 'OOO_REPLY',
    offHoursMessage:
      'Thank you for messaging! We are currently outside operating hours (09:00–21:00). Your message has been queued and we will respond when business hours resume.',
  },
  holidayOverrides: [],
};

export default function TimingAutomationPanel({ settings, onUpdateSettings, updating }) {
  const [config, setConfig] = useState(() => ({
    ...DEFAULT_CONFIG,
    ...(settings?.timingAutomation || {}),
  }));
  const [savedNotice, setSavedNotice] = useState('');
  const [newHoliday, setNewHoliday] = useState({
    date: '',
    name: '',
    mode: 'GREETING',
    message: '',
    isRecurringYearly: false,
  });

  useEffect(() => {
    if (settings?.timingAutomation) {
      setConfig({
        ...DEFAULT_CONFIG,
        ...settings.timingAutomation,
        delayTiers: { ...DEFAULT_CONFIG.delayTiers, ...(settings.timingAutomation.delayTiers || {}) },
        typingSimulation: { ...DEFAULT_CONFIG.typingSimulation, ...(settings.timingAutomation.typingSimulation || {}) },
        schedule: { ...DEFAULT_CONFIG.schedule, ...(settings.timingAutomation.schedule || {}) },
        holidayOverrides: Array.isArray(settings.timingAutomation.holidayOverrides)
          ? settings.timingAutomation.holidayOverrides
          : [],
      });
    }
  }, [settings?.timingAutomation]);

  const handleSave = async () => {
    if (!onUpdateSettings) return;
    const ok = await onUpdateSettings({ timingAutomation: config });
    if (ok) {
      setSavedNotice('Timing, typing & holiday rules saved!');
      setTimeout(() => setSavedNotice(''), 3200);
    }
  };

  const toggleDay = (dayId) => {
    setConfig((prev) => {
      const current = prev.schedule.activeDays || [];
      const next = current.includes(dayId)
        ? current.filter((d) => d !== dayId)
        : [...current, dayId];
      return { ...prev, schedule: { ...prev.schedule, activeDays: next } };
    });
  };

  const addHoliday = () => {
    if (!newHoliday.date || !newHoliday.name.trim()) return;
    setConfig((prev) => ({
      ...prev,
      holidayOverrides: [...(prev.holidayOverrides || []), { ...newHoliday, name: newHoliday.name.trim() }],
    }));
    setNewHoliday({ date: '', name: '', mode: 'GREETING', message: '', isRecurringYearly: false });
  };

  const removeHoliday = (idx) => {
    setConfig((prev) => ({
      ...prev,
      holidayOverrides: prev.holidayOverrides.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Master Enable Bar */}
      <div
        className="pro-card"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              background: config.enabled ? 'var(--accent-emerald-soft)' : 'rgba(255,255,255,0.06)',
              color: config.enabled ? 'var(--accent-emerald)' : 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Clock size={19} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
                Smart Delay, Typing &amp; Override Engine
              </span>
              <span className={config.enabled ? 'pro-badge pro-badge-emerald' : 'pro-badge pro-badge-neutral'}>
                {config.enabled ? 'ACTIVE' : 'OFF'}
              </span>
            </div>
            <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Intelligent 3s / 5s / 15s delay tiers, 45–60 WPM typing pulses, operating schedule, and strict holiday overrides.
            </p>
          </div>
        </div>

        <ToggleSwitch
          checked={Boolean(config.enabled)}
          onChange={(val) => setConfig((prev) => ({ ...prev, enabled: val }))}
          label="Enable Smart Timing Automation"
          accent="emerald"
        />
      </div>

      {/* Response Delay Tiers (3s / 5s / 15s) */}
      <div className="pro-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 9,
                background: 'var(--accent-cyan-soft)',
                color: 'var(--accent-cyan)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={16} />
            </div>
            <div>
              <h4 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Response Delay Timers
              </h4>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                Human-like response pacing with dynamic jitter
              </div>
            </div>
          </div>
          <span className="pro-badge pro-badge-cyan pro-tabular">
            Jitter ±{config.delayTiers.jitterPercent}%
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          {[
            {
              key: 'shortMs',
              label: 'Short / Ack',
              desc: 'hi, ok, thanks, haan',
              color: 'var(--accent-emerald)',
              soft: 'var(--accent-emerald-soft)',
              border: 'rgba(37, 211, 102, 0.28)',
              presets: [2, 3, 4],
            },
            {
              key: 'standardMs',
              label: 'Standard Reply',
              desc: 'Normal chat & info',
              color: 'var(--accent-cyan)',
              soft: 'var(--accent-cyan-soft)',
              border: 'rgba(56, 189, 248, 0.28)',
              presets: [5, 7, 10],
            },
            {
              key: 'complexMs',
              label: 'Complex / Multi-Part',
              desc: 'Long, media & queries',
              color: 'var(--accent-violet)',
              soft: 'var(--accent-violet-soft)',
              border: 'rgba(168, 85, 247, 0.28)',
              presets: [12, 15, 20],
            },
          ].map((tier) => {
            const sec = Math.max(1, Math.min(30, Math.round((config.delayTiers[tier.key] || 3000) / 1000)));
            const jitter = Number(config.delayTiers.jitterPercent || 0) / 100;
            const minSec = Math.max(1, sec * (1 - jitter)).toFixed(1);
            const maxSec = (sec * (1 + jitter)).toFixed(1);

            const updateSec = (nextVal) =>
              setConfig((prev) => ({
                ...prev,
                delayTiers: {
                  ...prev.delayTiers,
                  [tier.key]: Math.max(1, Math.min(30, Number(nextVal) || 1)) * 1000,
                },
              }));

            return (
              <div
                key={tier.key}
                style={{
                  padding: 16,
                  borderRadius: 14,
                  background: 'linear-gradient(180deg, rgba(255,255,255,0.035) 0%, rgba(11,17,32,0.65) 100%)',
                  border: `1px solid ${tier.border}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: '0.84rem', fontWeight: 700, color: tier.color }}>{tier.label}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>{tier.desc}</div>
                  </div>
                  <div
                    className="pro-tabular"
                    style={{
                      fontSize: '1.55rem',
                      fontWeight: 800,
                      letterSpacing: '-0.03em',
                      lineHeight: 1,
                      color: tier.color,
                    }}
                  >
                    {sec}
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, opacity: 0.8, marginLeft: 2 }}>s</span>
                  </div>
                </div>

                {/* Stepper Row */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 8px',
                    borderRadius: 10,
                    background: 'rgba(6, 9, 17, 0.6)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <button
                    type="button"
                    className="persona-pill-btn"
                    aria-label={`Decrease ${tier.label} delay`}
                    onClick={() => updateSec(sec - 1)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      border: '1px solid var(--border-hairline)',
                      background: 'rgba(255,255,255,0.05)',
                      color: 'var(--text-primary)',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      cursor: 'pointer',
                    }}
                  >
                    −
                  </button>
                  <span className="pro-tabular" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    Range: <strong style={{ color: 'var(--text-primary)' }}>{minSec}s – {maxSec}s</strong>
                  </span>
                  <button
                    type="button"
                    className="persona-pill-btn"
                    aria-label={`Increase ${tier.label} delay`}
                    onClick={() => updateSec(sec + 1)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      border: '1px solid var(--border-hairline)',
                      background: 'rgba(255,255,255,0.05)',
                      color: 'var(--text-primary)',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      cursor: 'pointer',
                    }}
                  >
                    +
                  </button>
                </div>

                {/* Preset Quick Chips */}
                <div style={{ display: 'flex', gap: 6 }}>
                  {tier.presets.map((p) => {
                    const active = sec === p;
                    return (
                      <button
                        type="button"
                        key={p}
                        className="persona-pill-btn pro-tabular"
                        onClick={() => updateSec(p)}
                        style={{
                          flex: 1,
                          padding: '4px 0',
                          borderRadius: 8,
                          fontSize: '0.72rem',
                          fontWeight: active ? 700 : 500,
                          cursor: 'pointer',
                          background: active ? tier.soft : 'rgba(255,255,255,0.03)',
                          color: active ? tier.color : 'var(--text-secondary)',
                          border: active ? `1px solid ${tier.color}` : '1px solid var(--border-hairline)',
                        }}
                      >
                        {p}s
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sleek Typing Simulation & Jitter Slider Bar */}
        <div
          style={{
            marginTop: 16,
            padding: '14px 16px',
            borderRadius: 12,
            background: 'rgba(6, 9, 17, 0.55)',
            border: '1px solid var(--border-hairline)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Keyboard size={16} color="var(--accent-emerald)" />
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Typing Speed:</span>
            <span className="pro-badge pro-badge-emerald pro-tabular">
              {config.typingSimulation.minWpm}–{config.typingSimulation.maxWpm} WPM
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, marginLeft: 4 }} aria-hidden="true">
              <span className="pro-typing-dot" />
              <span className="pro-typing-dot" />
              <span className="pro-typing-dot" />
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: '1 1 220px', maxWidth: 340 }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', fontWeight: 600 }}>
              Human Jitter
            </span>
            <input
              type="range"
              min={0}
              max={25}
              aria-label="Human Jitter percentage"
              className="pro-range"
              style={{ flex: 1 }}
              value={config.delayTiers.jitterPercent}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  delayTiers: { ...prev.delayTiers, jitterPercent: Number(e.target.value) },
                }))
              }
            />
            <span className="pro-badge pro-badge-cyan pro-tabular" style={{ minWidth: 48, justifyContent: 'center' }}>
              ±{config.delayTiers.jitterPercent}%
            </span>
          </div>
        </div>
      </div>

      {/* Operating Window Schedule */}
      <div className="pro-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CalendarDays size={16} color="var(--accent-emerald)" />
            <h4 style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
              Operating Hours Schedule
            </h4>
          </div>
          <ToggleSwitch
            size="sm"
            checked={Boolean(config.schedule.enabled)}
            onChange={(val) => setConfig((prev) => ({ ...prev, schedule: { ...prev.schedule, enabled: val } }))}
            label="Enable Operating Hours Schedule"
            accent="emerald"
          />
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          {DAY_LABELS.map((d) => {
            const active = (config.schedule.activeDays || []).includes(d.id);
            return (
              <button
                type="button"
                key={d.id}
                className="persona-pill-btn"
                onClick={() => toggleDay(d.id)}
                style={{
                  padding: '5px 11px',
                  borderRadius: 999,
                  fontSize: '0.74rem',
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer',
                  background: active ? 'var(--accent-emerald-soft)' : 'rgba(255,255,255,0.03)',
                  color: active ? 'var(--accent-emerald)' : 'var(--text-muted)',
                  border: active ? '1px solid rgba(37, 211, 102, 0.45)' : '1px solid var(--border-hairline)',
                }}
              >
                {d.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 4 }}>Start Time</label>
            <input
              type="time"
              className="text-input pro-tabular"
              style={{ height: 38, margin: 0 }}
              value={config.schedule.startTime}
              onChange={(e) => setConfig((prev) => ({ ...prev, schedule: { ...prev.schedule, startTime: e.target.value } }))}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 4 }}>End Time</label>
            <input
              type="time"
              className="text-input pro-tabular"
              style={{ height: 38, margin: 0 }}
              value={config.schedule.endTime}
              onChange={(e) => setConfig((prev) => ({ ...prev, schedule: { ...prev.schedule, endTime: e.target.value } }))}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 4 }}>Off-Hours Action</label>
            <select
              className="text-input"
              style={{ height: 38, margin: 0, background: 'var(--surface-2)', color: 'var(--text-primary)' }}
              value={config.schedule.offHoursAction}
              onChange={(e) => setConfig((prev) => ({ ...prev, schedule: { ...prev.schedule, offHoursAction: e.target.value } }))}
            >
              <option value="OOO_REPLY">Send Out-of-Office (OOO) Reply</option>
              <option value="SILENT_QUEUE">Hold / Queue Silently</option>
            </select>
          </div>
        </div>

        <textarea
          rows={2}
          className="text-input"
          placeholder="Out-of-office reply message..."
          value={config.schedule.offHoursMessage}
          onChange={(e) => setConfig((prev) => ({ ...prev, schedule: { ...prev.schedule, offHoursMessage: e.target.value } }))}
          style={{ fontSize: '0.82rem', margin: 0 }}
        />
      </div>

      {/* Holiday & Special Event Overrides (Strict Precedence) */}
      <div className="pro-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertCircle size={16} color="var(--accent-amber)" />
            <h4 style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
              Holiday &amp; Special Event Overrides
            </h4>
          </div>
          <span className="pro-badge pro-badge-amber">Strict Precedence</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginBottom: 10 }}>
          <input
            type="date"
            className="text-input pro-tabular"
            style={{ height: 36, margin: 0, fontSize: '0.8rem' }}
            value={newHoliday.date}
            onChange={(e) => setNewHoliday((prev) => ({ ...prev, date: e.target.value }))}
          />
          <input
            type="text"
            className="text-input"
            placeholder="Event / Holiday Name"
            style={{ height: 36, margin: 0, fontSize: '0.8rem' }}
            value={newHoliday.name}
            onChange={(e) => setNewHoliday((prev) => ({ ...prev, name: e.target.value }))}
          />
          <select
            className="text-input"
            style={{ height: 36, margin: 0, fontSize: '0.8rem', background: 'var(--surface-2)', color: 'var(--text-primary)' }}
            value={newHoliday.mode}
            onChange={(e) => setNewHoliday((prev) => ({ ...prev, mode: e.target.value }))}
          >
            <option value="GREETING">Custom Holiday Greeting</option>
            <option value="SILENT_HOLD">Silent Holding Pattern</option>
            <option value="NORMAL">Normal AI Reply</option>
          </select>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={addHoliday}
            style={{ height: 36, padding: '0 12px', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
          >
            <Plus size={14} /> Add Override
          </button>
        </div>

        {newHoliday.mode === 'GREETING' && (
          <input
            type="text"
            className="text-input"
            placeholder="Holiday greeting message (optional)..."
            style={{ height: 36, margin: '0 0 10px', fontSize: '0.8rem' }}
            value={newHoliday.message}
            onChange={(e) => setNewHoliday((prev) => ({ ...prev, message: e.target.value }))}
          />
        )}

        {(config.holidayOverrides || []).length === 0 ? (
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', padding: '8px 0' }}>
            No holiday overrides configured yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {config.holidayOverrides.map((h, idx) => (
              <div
                key={`${h.date}-${idx}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-hairline)',
                  gap: 10,
                }}
              >
                <div style={{ fontSize: '0.8rem', color: 'var(--text-primary)' }}>
                  <span className="pro-tabular" style={{ fontWeight: 700, color: 'var(--accent-amber)', marginRight: 8 }}>{h.date}</span>
                  <strong>{h.name}</strong>
                  <span className="pro-badge pro-badge-neutral" style={{ marginLeft: 8 }}>{h.mode}</span>
                </div>
                <button
                  type="button"
                  onClick={() => removeHoliday(idx)}
                  aria-label={`Remove ${h.name}`}
                  style={{ background: 'transparent', border: 'none', color: '#f87171', cursor: 'pointer' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Save Dock */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          {savedNotice && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--accent-emerald)', fontWeight: 600 }}>
              <CheckCircle2 size={15} /> {savedNotice}
            </span>
          )}
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleSave}
          disabled={updating}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', padding: '9px 18px' }}
        >
          <Save size={15} />
          {updating ? 'Saving...' : 'Save Timing & Override Rules'}
        </button>
      </div>
    </div>
  );
}
