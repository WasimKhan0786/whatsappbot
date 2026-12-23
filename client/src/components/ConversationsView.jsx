import React, { useState, useEffect, useRef } from 'react';
import {
  MessagesSquare,
  Search,
  Send,
  Pause,
  Play,
  RotateCcw,
  CheckCheck,
  Sparkles,
  User,
  AlertCircle,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react';

export default function ConversationsView({ contacts, logs, onRefresh }) {
  const safeContacts = Array.isArray(contacts) ? contacts : [];
  const safeLogs = Array.isArray(logs) ? logs : [];

  const [selectedContact, setSelectedContact] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [takeoverLoading, setTakeoverLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const messagesEndRef = useRef(null);

  const chatList = React.useMemo(() => {
    const map = new Map();

    safeContacts.forEach((c) => {
      const clean = (c.phoneNumber || '').replace(/\D/g, '');
      if (!clean) return;
      map.set(clean, {
        contactId: c._id,
        phoneNumber: c.phoneNumber,
        cleanPhone: clean,
        name: c.name || c.relationship || c.phoneNumber,
        relationship: c.relationship,
        isVip: true,
        personalAi: c.personalAi || {},
        lastMessage: 'No messages yet',
        lastTimestamp: c.createdAt || new Date(),
      });
    });

    safeLogs.forEach((log) => {
      const clean = (log.sender || '').replace(/\D/g, '');
      if (!clean) return;

      const existing = map.get(clean) || {
        contactId: null,
        phoneNumber: log.sender,
        cleanPhone: clean,
        name: log.sender,
        relationship: 'Unknown',
        isVip: false,
        personalAi: {},
        lastMessage: '',
        lastTimestamp: log.createdAt,
      };

      const msgText = log.messageOut || log.messageIn || '';
      if (!existing.lastMessage || new Date(log.createdAt) > new Date(existing.lastTimestamp)) {
        existing.lastMessage = msgText;
        existing.lastTimestamp = log.createdAt;
      }
      map.set(clean, existing);
    });

    let list = Array.from(map.values()).sort(
      (a, b) => new Date(b.lastTimestamp).getTime() - new Date(a.lastTimestamp).getTime()
    );

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phoneNumber.toLowerCase().includes(q) ||
          c.relationship.toLowerCase().includes(q)
      );
    }

    if (filterType === 'PERSONAL_AI') {
      list = list.filter((c) => c.personalAi?.enabled);
    } else if (filterType === 'TAKEOVER') {
      list = list.filter((c) => c.personalAi?.manualTakeover);
    }

    return list;
  }, [contacts, logs, searchQuery, filterType]);

  useEffect(() => {
    if (!selectedContact && chatList.length > 0) {
      setSelectedContact(chatList[0]);
    }
  }, [chatList, selectedContact]);

  const fetchMessages = async (contact) => {
    if (!contact) return;
    setLoadingMessages(true);
    try {
      if (contact.contactId) {
        const res = await fetch(`/api/whitelist/${contact.contactId}/personal-ai/messages`);
        const data = await res.json();
        if (data.success && data.logs) {
          setChatMessages(data.logs);
          return;
        }
      }

      const filtered = logs
        .filter((l) => (l.sender || '').replace(/\D/g, '') === contact.cleanPhone)
        .slice(0, 30);
      setChatMessages(filtered.reverse());
    } catch (err) {
      console.error('Failed to load conversation messages:', err);
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    if (selectedContact) {
      fetchMessages(selectedContact);
    }
  }, [selectedContact]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const handleSendMessage = async (e) => {
    e?.preventDefault();
    if (!inputText.trim() || !selectedContact || sending) return;

    setSending(true);
    const textToSend = inputText.trim();
    setInputText('');

    try {
      const res = await fetch('/api/messages/manual-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: selectedContact.phoneNumber,
          message: textToSend,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to dispatch message.');
      }

      setChatMessages((prev) => [
        ...prev,
        {
          _id: `manual_${Date.now()}`,
          sender: selectedContact.phoneNumber,
          messageIn: '',
          messageOut: textToSend,
          status: 'MANUAL_SENT',
          routingCategory: 'MANUAL_TAKEOVER',
          createdAt: new Date().toISOString(),
        },
      ]);

      if (typeof onRefresh === 'function') {
        onRefresh();
      }
    } catch (err) {
      console.error('Manual send error:', err);
      alert('Error sending message: ' + err.message);
    } finally {
      setSending(false);
    }
  };

  const handleToggleTakeover = async () => {
    if (!selectedContact?.contactId) {
      alert('This number must be registered in the VIP Whitelist to manage Human Takeover.');
      return;
    }

    setTakeoverLoading(true);
    const nextState = !selectedContact.personalAi?.manualTakeover;

    try {
      const res = await fetch(`/api/whitelist/${selectedContact.contactId}/personal-ai/takeover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ takeover: nextState }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to toggle takeover.');
      }

      setSelectedContact((prev) => ({
        ...prev,
        personalAi: { ...(prev.personalAi || {}), manualTakeover: nextState },
      }));

      if (typeof onRefresh === 'function') {
        onRefresh();
      }
    } catch (err) {
      console.error('Takeover toggle error:', err);
      alert('Error updating takeover: ' + err.message);
    } finally {
      setTakeoverLoading(false);
    }
  };

  const handleClearMemory = async () => {
    if (!selectedContact?.contactId) return;
    if (!window.confirm(`Clear multi-turn AI conversation memory for ${selectedContact.name}?`)) return;

    try {
      const res = await fetch(`/api/whitelist/${selectedContact.contactId}/personal-ai/memory`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        alert('Conversation memory cleared! Starting fresh.');
        fetchMessages(selectedContact);
      }
    } catch (err) {
      console.error('Error clearing memory:', err);
      alert('Failed to clear memory: ' + err.message);
    }
  };

  const isPersonalActive = Boolean(selectedContact?.personalAi?.enabled);
  const isTakeoverActive = Boolean(selectedContact?.personalAi?.manualTakeover);

  return (
    <div className={`conversations-shell pro-animate-in ${selectedContact ? 'has-selection' : ''}`}>
      {/* LEFT PANE: Participants & Chat List (21st.dev RuixenMonoChat inspired) */}
      <aside
        className="conversations-list-pane"
        style={{
          borderRight: '1px solid var(--border-hairline)',
          background: 'var(--surface-2)',
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
        }}
      >
        <div style={{ padding: '16px', borderBottom: '1px solid var(--border-hairline)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessagesSquare size={18} color="var(--accent-emerald)" />
              <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                Conversations
              </span>
            </div>
            <button
              type="button"
              className="chip-btn"
              onClick={() => {
                if (typeof onRefresh === 'function') onRefresh();
                if (selectedContact) fetchMessages(selectedContact);
              }}
              style={{ fontSize: '0.72rem', padding: '4px 9px' }}
              title="Refresh messages"
            >
              <RefreshCw size={11} style={{ marginRight: 4 }} />
              Refresh
            </button>
          </div>

          <div style={{ position: 'relative', marginBottom: 10 }}>
            <Search
              size={14}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
            <input
              type="text"
              aria-label="Search chats"
              placeholder="Search contact or number..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px 8px 34px',
                fontSize: '0.82rem',
                borderRadius: 10,
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid var(--border-hairline)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`chip-btn ${filterType === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilterType('ALL')}
              style={{
                fontSize: '0.71rem',
                padding: '3px 9px',
                background: filterType === 'ALL' ? 'var(--accent-emerald-soft)' : undefined,
                color: filterType === 'ALL' ? 'var(--accent-emerald)' : 'var(--text-secondary)',
                borderColor: filterType === 'ALL' ? 'rgba(37, 211, 102, 0.3)' : undefined,
              }}
            >
              All ({chatList.length})
            </button>
            <button
              type="button"
              className={`chip-btn ${filterType === 'PERSONAL_AI' ? 'active' : ''}`}
              onClick={() => setFilterType('PERSONAL_AI')}
              style={{
                fontSize: '0.71rem',
                padding: '3px 9px',
                background: filterType === 'PERSONAL_AI' ? 'var(--accent-pink-soft)' : undefined,
                color: filterType === 'PERSONAL_AI' ? 'var(--accent-pink)' : 'var(--text-secondary)',
                borderColor: filterType === 'PERSONAL_AI' ? 'rgba(236, 72, 153, 0.3)' : undefined,
              }}
            >
              Personal AI
            </button>
            <button
              type="button"
              className={`chip-btn ${filterType === 'TAKEOVER' ? 'active' : ''}`}
              onClick={() => setFilterType('TAKEOVER')}
              style={{
                fontSize: '0.71rem',
                padding: '3px 9px',
                background: filterType === 'TAKEOVER' ? 'var(--accent-amber-soft)' : undefined,
                color: filterType === 'TAKEOVER' ? 'var(--accent-amber)' : 'var(--text-secondary)',
                borderColor: filterType === 'TAKEOVER' ? 'rgba(245, 158, 11, 0.3)' : undefined,
              }}
            >
              Takeover
            </button>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {chatList.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              No chats found.
            </div>
          ) : (
            chatList.map((chat) => {
              const isSelected = selectedContact?.cleanPhone === chat.cleanPhone;
              const hasPersonalAi = Boolean(chat.personalAi?.enabled);
              const isTakeover = Boolean(chat.personalAi?.manualTakeover);

              return (
                <button
                  type="button"
                  key={chat.cleanPhone}
                  onClick={() => setSelectedContact(chat)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    border: 'none',
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    cursor: 'pointer',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                    background: isSelected ? 'rgba(37, 211, 102, 0.1)' : 'transparent',
                    borderLeft: isSelected ? '3px solid var(--accent-emerald)' : '3px solid transparent',
                    transition: 'background 0.15s ease',
                  }}
                >
                  <div style={{ position: 'relative', flexShrink: 0 }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: '50%',
                        background: hasPersonalAi
                          ? 'var(--accent-pink-soft)'
                          : chat.isVip
                          ? 'var(--accent-emerald-soft)'
                          : 'rgba(148, 163, 184, 0.15)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: hasPersonalAi ? 'var(--accent-pink)' : chat.isVip ? 'var(--accent-emerald)' : 'var(--text-secondary)',
                        fontWeight: 700,
                        fontSize: '0.95rem',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                      }}
                    >
                      {chat.name.charAt(0).toUpperCase()}
                    </div>
                    <span
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        right: 0,
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: isTakeover ? 'var(--accent-amber)' : hasPersonalAi ? 'var(--accent-pink)' : 'var(--accent-emerald)',
                        border: '2px solid var(--surface-2)',
                      }}
                    />
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                      <span
                        style={{
                          fontWeight: 600,
                          fontSize: '0.88rem',
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {chat.name}
                      </span>
                      <span className="pro-tabular" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                        {new Date(chat.lastTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          fontSize: '0.77rem',
                          color: 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          flex: 1,
                        }}
                      >
                        {chat.lastMessage || chat.phoneNumber}
                      </span>

                      {isTakeover ? (
                        <span className="pro-badge pro-badge-amber" style={{ padding: '1px 6px', fontSize: '0.64rem' }}>
                          Manual
                        </span>
                      ) : hasPersonalAi ? (
                        <span className="pro-badge pro-badge-pink" style={{ padding: '1px 6px', fontSize: '0.64rem' }}>
                          AI
                        </span>
                      ) : chat.isVip ? (
                        <span className="pro-badge pro-badge-emerald" style={{ padding: '1px 6px', fontSize: '0.64rem' }}>
                          VIP
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* RIGHT PANE: Live Chat Thread */}
      <section className="conversations-chat-pane" style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--surface-0)' }}>
        {selectedContact ? (
          <>
            <header
              style={{
                padding: '13px 18px',
                background: 'var(--surface-2)',
                borderBottom: '1px solid var(--border-hairline)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button
                  type="button"
                  className="chip-btn conversations-mobile-back"
                  onClick={() => setSelectedContact(null)}
                  aria-label="Back to chat list"
                  style={{ padding: '6px 8px' }}
                >
                  <ArrowLeft size={15} />
                </button>

                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    background: isPersonalActive ? 'var(--accent-pink-soft)' : 'var(--accent-emerald-soft)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: isPersonalActive ? 'var(--accent-pink)' : 'var(--accent-emerald)',
                    fontWeight: 700,
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                  }}
                >
                  {selectedContact.name.charAt(0).toUpperCase()}
                </div>

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {selectedContact.name}
                    </h4>
                    {selectedContact.isVip && (
                      <span className="pro-badge pro-badge-emerald">
                        VIP · {selectedContact.relationship}
                      </span>
                    )}
                  </div>
                  <div className="pro-tabular" style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {selectedContact.phoneNumber} • {isTakeoverActive ? 'Human Takeover Active' : isPersonalActive ? 'Personal AI Active' : 'Standard Bot'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {selectedContact.contactId && (
                  <>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={handleToggleTakeover}
                      disabled={takeoverLoading}
                      style={{
                        background: isTakeoverActive ? 'var(--accent-amber-soft)' : 'var(--accent-cyan-soft)',
                        color: isTakeoverActive ? 'var(--accent-amber)' : 'var(--accent-cyan)',
                        borderColor: isTakeoverActive ? 'rgba(245, 158, 11, 0.35)' : 'rgba(56, 189, 248, 0.35)',
                        fontSize: '0.76rem',
                        fontWeight: 600,
                      }}
                    >
                      {isTakeoverActive ? <Play size={13} style={{ marginRight: 5 }} /> : <Pause size={13} style={{ marginRight: 5 }} />}
                      {isTakeoverActive ? 'Resume AI' : 'Human Takeover'}
                    </button>

                    <button
                      type="button"
                      className="chip-btn"
                      onClick={handleClearMemory}
                      style={{
                        background: 'var(--accent-rose-soft)',
                        color: 'var(--accent-rose)',
                        borderColor: 'rgba(244, 63, 94, 0.3)',
                        fontSize: '0.76rem',
                      }}
                      title="Clear multi-turn AI context"
                    >
                      <RotateCcw size={13} style={{ marginRight: 4 }} />
                      Clear Context
                    </button>
                  </>
                )}
              </div>
            </header>

            {isTakeoverActive && (
              <div
                style={{
                  padding: '9px 18px',
                  background: 'rgba(245, 158, 11, 0.12)',
                  borderBottom: '1px solid rgba(245, 158, 11, 0.25)',
                  fontSize: '0.8rem',
                  color: '#fde047',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <AlertCircle size={15} />
                <span>
                  <strong>Human Takeover Active:</strong> Automated AI replies are paused. You have full manual control.
                </span>
              </div>
            )}

            <div
              className="pro-dot-grid"
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '18px 22px',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              {loadingMessages ? (
                <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Loading chat exchange...
                </div>
              ) : chatMessages.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  No messages recorded with this contact yet. Send a message below or await incoming traffic.
                </div>
              ) : (
                chatMessages.map((msg, idx) => (
                  <React.Fragment key={msg._id || idx}>
                    {msg.messageIn && (
                      <div
                        style={{
                          alignSelf: 'flex-start',
                          maxWidth: '76%',
                          background: 'var(--surface-3)',
                          borderRadius: '14px 14px 14px 4px',
                          padding: '10px 14px',
                          color: 'var(--text-primary)',
                          boxShadow: '0 4px 14px rgba(0, 0, 0, 0.28)',
                          border: '1px solid var(--border-hairline)',
                        }}
                      >
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginBottom: 3, fontWeight: 600 }}>
                          {selectedContact.name}
                        </div>
                        <div style={{ fontSize: '0.88rem', lineHeight: 1.5 }}>{msg.messageIn}</div>
                        <div className="pro-tabular" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'right', marginTop: 4 }}>
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    )}

                    {msg.messageOut && (
                      <div
                        style={{
                          alignSelf: 'flex-end',
                          maxWidth: '76%',
                          background:
                            msg.routingCategory === 'MANUAL_TAKEOVER'
                              ? 'linear-gradient(135deg, #0369a1 0%, #075985 100%)'
                              : 'linear-gradient(135deg, #064e3b 0%, #065f46 100%)',
                          borderRadius: '14px 14px 4px 14px',
                          padding: '10px 14px',
                          color: 'var(--text-primary)',
                          boxShadow: '0 4px 14px rgba(0, 0, 0, 0.32)',
                          border: '1px solid rgba(37, 211, 102, 0.22)',
                        }}
                      >
                        <div
                          style={{
                            fontSize: '0.72rem',
                            color: msg.routingCategory === 'MANUAL_TAKEOVER' ? '#bae6fd' : '#86efac',
                            marginBottom: 3,
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          {msg.routingCategory === 'MANUAL_TAKEOVER' ? (
                            <>
                              <User size={11} /> Wasim Khan (Manual)
                            </>
                          ) : (
                            <>
                              <Sparkles size={11} /> Gemini AI
                            </>
                          )}
                        </div>
                        <div style={{ fontSize: '0.88rem', lineHeight: 1.5 }}>{msg.messageOut}</div>
                        <div
                          className="pro-tabular"
                          style={{
                            fontSize: '0.68rem',
                            color: 'rgba(255, 255, 255, 0.65)',
                            textAlign: 'right',
                            marginTop: 4,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'flex-end',
                            gap: 4,
                          }}
                        >
                          <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          <CheckCheck size={13} color="var(--accent-emerald)" />
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSendMessage}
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
                aria-label="Reply message"
                placeholder={
                  isTakeoverActive
                    ? 'Type a manual reply as Wasim Khan (Human Takeover active)...'
                    : 'Type a manual message (synced to AI memory)...'
                }
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={sending}
                style={{
                  flex: 1,
                  padding: '11px 18px',
                  borderRadius: 999,
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid var(--border-hairline)',
                  color: 'var(--text-primary)',
                  fontSize: '0.88rem',
                  outline: 'none',
                }}
              />

              <button
                type="submit"
                aria-label="Send message"
                disabled={!inputText.trim() || sending}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: '50%',
                  background: inputText.trim() ? 'var(--accent-emerald)' : 'rgba(255, 255, 255, 0.08)',
                  color: inputText.trim() ? '#000' : 'var(--text-muted)',
                  border: 'none',
                  cursor: inputText.trim() ? 'pointer' : 'default',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s ease',
                  flexShrink: 0,
                }}
              >
                <Send size={17} />
              </button>
            </form>
          </>
        ) : (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-muted)',
              gap: 12,
            }}
          >
            <MessagesSquare size={44} color="rgba(255, 255, 255, 0.14)" />
            <p style={{ margin: 0, fontSize: '0.9rem' }}>Select a conversation from the left to view messages</p>
          </div>
        )}
      </section>
    </div>
  );
}
