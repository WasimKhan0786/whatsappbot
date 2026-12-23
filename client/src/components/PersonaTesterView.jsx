import React, { useState, useEffect, useRef } from 'react';
import {
  FlaskConical,
  Send,
  Sparkles,
  Trash2,
  User,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Heart,
  Flame,
  Smile,
} from 'lucide-react';

const TONE_OPTIONS = [
  { key: 'LOVE', label: 'Love', icon: Heart, color: 'var(--accent-pink)', bg: 'var(--accent-pink-soft)' },
  { key: 'RESPECTFUL', label: 'Respectful', icon: ShieldCheck, color: 'var(--accent-cyan)', bg: 'var(--accent-cyan-soft)' },
  { key: 'ANGRY', label: 'Angry', icon: Flame, color: 'var(--accent-rose)', bg: 'var(--accent-rose-soft)' },
  { key: 'CASUAL', label: 'Casual', icon: Smile, color: 'var(--accent-emerald)', bg: 'var(--accent-emerald-soft)' },
];

const QUICK_PROMPTS = [
  'Hello kaise ho?',
  'What are you doing right now?',
  'Khana khaya?',
  'Aaj kya plan hai?',
  'Late reply kyu diya?',
];

/**
 * Interactive Persona Reply Tester — lets the user pick a VIP contact,
 * inspect/switch its active persona tone, send test messages via /api/simulate,
 * and verify exact AI replies before messaging on real WhatsApp.
 */
export default function PersonaTesterView({ contacts = [], onContactsUpdated, onRefresh }) {
  const safeContacts = Array.isArray(contacts) ? contacts : [];

  const [selectedContactId, setSelectedContactId] = useState('');
  const [selectedTone, setSelectedTone] = useState('RESPECTFUL');
  const [customPhone, setCustomPhone] = useState('');
  const [messageInput, setMessageInput] = useState('');
  const [sending, setSending] = useState(false);
  const [updatingTone, setUpdatingTone] = useState(false);
  const [testMessages, setTestMessages] = useState([]);
  const [notice, setNotice] = useState('');
  const bottomRef = useRef(null);

  const selectedContact = safeContacts.find((c) => c._id === selectedContactId) || null;

  useEffect(() => {
    if (!selectedContactId && safeContacts.length > 0) {
      const preferred = safeContacts.find((c) => c.personalAi?.enabled) || safeContacts[0];
      setSelectedContactId(preferred._id);
      const tone = preferred.personalAi?.personality || preferred.persona || 'RESPECTFUL';
      setSelectedTone(['LOVE', 'RESPECTFUL', 'ANGRY', 'CASUAL'].includes(tone) ? tone : 'RESPECTFUL');
    }
  }, [safeContacts, selectedContactId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [testMessages]);

  const handleSelectContact = (id) => {
    setSelectedContactId(id);
    const c = safeContacts.find((item) => item._id === id);
    if (c) {
      const tone = c.personalAi?.personality || c.persona || 'RESPECTFUL';
      setSelectedTone(['LOVE', 'RESPECTFUL', 'ANGRY', 'CASUAL'].includes(tone) ? tone : 'RESPECTFUL');
    }
  };

  const handleSwitchPersona = async (toneKey) => {
    setSelectedTone(toneKey);
    if (!selectedContact) return;
    setUpdatingTone(true);
    setNotice('');
    try {
      const res = await fetch(`/api/whitelist/${selectedContact._id}/persona`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ persona: toneKey }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to update persona');
      setNotice(`Active persona updated to ${toneKey} for ${selectedContact.name || selectedContact.phoneNumber}`);
      onContactsUpdated?.();
      setTimeout(() => setNotice(''), 2800);
    } catch (err) {
      setNotice(`Error: ${err.message}`);
    } finally {
      setUpdatingTone(false);
    }
  };

  const handleSendTest = async (textOverride) => {
    const text = String(textOverride ?? messageInput).trim();
    const targetPhone = selectedContact?.phoneNumber || customPhone.trim();
    if (!text || !targetPhone || sending) return;

    if (!textOverride) setMessageInput('');
    setSending(true);
    const startedAt = performance.now();

    const userEntry = {
      id: `u_${Date.now()}`,
      role: 'user',
      text,
      phone: targetPhone,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setTestMessages((prev) => [...prev, userEntry]);

    try {
      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: targetPhone,
          messageText: text,
        }),
      });
      const data = await res.json();
      const latencyMs = Math.round(performance.now() - startedAt);
      const reply = data.replyText || data.reply || data.message || '(No reply returned)';

      setTestMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'ai',
          text: reply,
          status: data.status || (data.success ? 'PROCESSED' : 'FILTERED'),
          routingCategory: data.routingCategory || '',
          tone: selectedTone,
          latencyMs,
          success: Boolean(data.success),
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      onRefresh?.();
    } catch (err) {
      setTestMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'ai',
          text: `Request failed: ${err.message}`,
          status: 'ERROR',
          tone: selectedTone,
          success: false,
          latencyMs: Math.round(performance.now() - startedAt),
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="pro-animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header Banner */}
      <div className="pro-hero-banner" style={{ padding: '20px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'var(--accent-cyan-soft)',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                color: 'var(--accent-cyan)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FlaskConical size={22} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                AI Persona Reply Tester
              </h2>
              <p style={{ margin: '3px 0 0', fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                Test karo ki active persona (<strong style={{ color: 'var(--text-primary)' }}>Love / Respectful / Angry / Casual</strong>) me AI kaisa reply de raha hai — bina real WhatsApp spam kiye.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="chip-btn"
            onClick={() => setTestMessages([])}
            disabled={testMessages.length === 0}
            style={{ fontSize: '0.78rem', padding: '7px 12px' }}
          >
            <Trash2 size={13} style={{ marginRight: 5 }} />
            Clear Test Chat
          </button>
        </div>
      </div>

      {/* Controls Row: Contact + Active Persona Tone */}
      <div className="pro-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
              Select VIP Contact to Test
            </label>
            <select
              className="text-input"
              aria-label="Select VIP contact"
              style={{ height: 40, margin: 0, background: 'var(--surface-2)', color: 'var(--text-primary)' }}
              value={selectedContactId}
              onChange={(e) => handleSelectContact(e.target.value)}
            >
              <option value="">-- Use Custom Number --</option>
              {safeContacts.map((c) => (
                <option key={c._id} value={c._id}>
                  {(c.name || c.relationship || 'VIP')} ({c.phoneNumber}) {c.autoReplyEnabled === false ? '[Auto OFF]' : ''}
                </option>
              ))}
            </select>
          </div>

          {!selectedContactId && (
            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Custom Phone Number (E.164)
              </label>
              <input
                type="text"
                className="text-input pro-tabular"
                style={{ height: 40, margin: 0 }}
                placeholder="+919876543210"
                value={customPhone}
                onChange={(e) => setCustomPhone(e.target.value)}
              />
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
              Active Persona Tone (Live Sync)
            </label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {TONE_OPTIONS.map((t) => {
                const Icon = t.icon;
                const active = selectedTone === t.key;
                return (
                  <button
                    type="button"
                    key={t.key}
                    disabled={updatingTone}
                    className="persona-pill-btn"
                    onClick={() => handleSwitchPersona(t.key)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '8px 11px',
                      borderRadius: 10,
                      fontSize: '0.76rem',
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                      background: active ? t.bg : 'rgba(255,255,255,0.03)',
                      color: active ? t.color : 'var(--text-secondary)',
                      border: active ? `1px solid ${t.color}` : '1px solid var(--border-hairline)',
                      boxShadow: active ? `0 0 12px ${t.bg}` : 'none',
                    }}
                  >
                    <Icon size={13} />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {notice && (
          <div style={{ fontSize: '0.78rem', color: 'var(--accent-emerald)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={14} /> {notice}
          </div>
        )}

        {/* Quick Sample Prompts */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginRight: 4 }}>Quick Test:</span>
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="persona-pill-btn"
              disabled={sending}
              onClick={() => handleSendTest(prompt)}
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: '0.73rem',
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid var(--border-hairline)',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Live Test Chat Window */}
      <div
        className="pro-card"
        style={{
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          height: '52vh',
          minHeight: 380,
          overflow: 'hidden',
        }}
      >
        <div
          className="pro-dot-grid"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            background: 'var(--surface-0)',
          }}
        >
          {testMessages.length === 0 ? (
            <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--text-muted)', maxWidth: 380 }}>
              <FlaskConical size={36} style={{ opacity: 0.35, marginBottom: 10 }} />
              <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Ready to test AI replies
              </div>
              <p style={{ fontSize: '0.78rem', margin: '4px 0 0' }}>
                Upar se persona select karo aur neeche koi bhi message bhej kar real-time reply check karo.
              </p>
            </div>
          ) : (
            testMessages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-start' : 'flex-end',
                  maxWidth: '78%',
                  padding: '10px 14px',
                  borderRadius: m.role === 'user' ? '14px 14px 14px 4px' : '14px 14px 4px 14px',
                  background:
                    m.role === 'user'
                      ? 'var(--surface-3)'
                      : m.success
                      ? 'linear-gradient(135deg, #064e3b 0%, #065f46 100%)'
                      : 'rgba(244, 63, 94, 0.14)',
                  border:
                    m.role === 'user'
                      ? '1px solid var(--border-hairline)'
                      : m.success
                      ? '1px solid rgba(37, 211, 102, 0.28)'
                      : '1px solid rgba(244, 63, 94, 0.35)',
                  color: 'var(--text-primary)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.7rem', marginBottom: 4, color: m.role === 'user' ? 'var(--text-secondary)' : '#86efac', fontWeight: 600 }}>
                  {m.role === 'user' ? (
                    <>
                      <User size={11} /> Test Input ({m.phone})
                    </>
                  ) : (
                    <>
                      {m.success ? <Sparkles size={11} /> : <AlertTriangle size={11} color="#fb7185" />}
                      <span>AI Reply · {m.tone}</span>
                      {m.status && <span className="pro-badge pro-badge-neutral" style={{ padding: '0px 6px', fontSize: '0.62rem' }}>{m.status}</span>}
                    </>
                  )}
                </div>
                <div style={{ fontSize: '0.88rem', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{m.text}</div>
                <div className="pro-tabular" style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, fontSize: '0.67rem', color: 'rgba(255,255,255,0.58)', marginTop: 4 }}>
                  {m.latencyMs !== undefined && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <Clock size={10} /> {m.latencyMs}ms
                    </span>
                  )}
                  <span>{m.time}</span>
                </div>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendTest();
          }}
          style={{
            padding: '12px 16px',
            background: 'var(--surface-2)',
            borderTop: '1px solid var(--border-hairline)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <input
            type="text"
            aria-label="Test message input"
            placeholder="Type a test message to check AI reply..."
            value={messageInput}
            onChange={(e) => setMessageInput(e.target.value)}
            disabled={sending}
            style={{
              flex: 1,
              padding: '10px 16px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid var(--border-hairline)',
              color: 'var(--text-primary)',
              fontSize: '0.88rem',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            aria-label="Send test message"
            disabled={sending || !messageInput.trim()}
            style={{
              height: 40,
              padding: '0 16px',
              borderRadius: 999,
              border: 'none',
              cursor: sending || !messageInput.trim() ? 'default' : 'pointer',
              background: messageInput.trim() ? 'var(--accent-emerald)' : 'rgba(255,255,255,0.08)',
              color: messageInput.trim() ? '#05140b' : 'var(--text-muted)',
              fontWeight: 700,
              fontSize: '0.82rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Send size={14} />
            {sending ? 'Testing...' : 'Test Reply'}
          </button>
        </form>
      </div>
    </div>
  );
}
