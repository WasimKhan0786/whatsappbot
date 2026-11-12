import React, { useState, useEffect, useRef } from 'react';
import {
  MessagesSquare,
  Search,
  Send,
  Pause,
  Play,
  RotateCcw,
  CheckCheck,
  Clock,
  Sparkles,
  User,
  ShieldCheck,
  Heart,
  AlertCircle,
  RefreshCw,
  Phone,
  Filter,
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
  const [filterType, setFilterType] = useState('ALL'); // ALL, PERSONAL_AI, TAKEOVER
  const messagesEndRef = useRef(null);

  // Group recent logs by sender phone number
  const chatList = React.useMemo(() => {
    const map = new Map();

    // 1. Seed with VIP contacts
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
        unreadCount: 0,
      });
    });

    // 2. Overlay logs to find last message and conversation state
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
        unreadCount: 0,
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

  // Select initial contact if none selected
  useEffect(() => {
    if (!selectedContact && chatList.length > 0) {
      setSelectedContact(chatList[0]);
    }
  }, [chatList, selectedContact]);

  // Fetch messages for selected contact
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

      // Fallback: filter global logs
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

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Manual Send Handler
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

      // Optimistically add message to feed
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

  // Toggle Human Takeover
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

  // Clear Memory Handler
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
    <div
      className="conversations-wrapper"
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(280px, 340px) 1fr',
        height: '76vh',
        minHeight: 580,
        background: '#0b1120',
        borderRadius: 16,
        border: '1px solid rgba(255, 255, 255, 0.08)',
        overflow: 'hidden',
        boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4)',
      }}
    >
      {/* LEFT PANE: Chat List */}
      <div
        style={{
          borderRight: '1px solid rgba(255, 255, 255, 0.08)',
          background: '#0f172a',
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
        }}
      >
        {/* Search & Filter Header */}
        <div style={{ padding: '14px 16px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessagesSquare size={18} color="#25D366" />
              <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#f8fafc' }}>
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
              style={{ fontSize: '0.72rem', padding: '3px 8px' }}
              title="Refresh messages"
            >
              <RefreshCw size={11} style={{ marginRight: 4 }} />
              Refresh
            </button>
          </div>

          <div style={{ position: 'relative', marginBottom: 8 }}>
            <Search
              size={14}
              color="#64748b"
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder="Search chat or number..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '7px 10px 7px 32px',
                fontSize: '0.82rem',
                borderRadius: 8,
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#f8fafc',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`chip-btn ${filterType === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilterType('ALL')}
              style={{
                fontSize: '0.7rem',
                padding: '2px 8px',
                background: filterType === 'ALL' ? 'rgba(37, 211, 102, 0.2)' : undefined,
                color: filterType === 'ALL' ? '#25D366' : '#94a3b8',
              }}
            >
              All ({chatList.length})
            </button>
            <button
              type="button"
              className={`chip-btn ${filterType === 'PERSONAL_AI' ? 'active' : ''}`}
              onClick={() => setFilterType('PERSONAL_AI')}
              style={{
                fontSize: '0.7rem',
                padding: '2px 8px',
                background: filterType === 'PERSONAL_AI' ? 'rgba(236, 72, 153, 0.2)' : undefined,
                color: filterType === 'PERSONAL_AI' ? '#ec4899' : '#94a3b8',
              }}
            >
              💖 Personal AI
            </button>
            <button
              type="button"
              className={`chip-btn ${filterType === 'TAKEOVER' ? 'active' : ''}`}
              onClick={() => setFilterType('TAKEOVER')}
              style={{
                fontSize: '0.7rem',
                padding: '2px 8px',
                background: filterType === 'TAKEOVER' ? 'rgba(245, 158, 11, 0.2)' : undefined,
                color: filterType === 'TAKEOVER' ? '#f59e0b' : '#94a3b8',
              }}
            >
              🖐️ Takeover
            </button>
          </div>
        </div>

        {/* Chat List Items */}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {chatList.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#64748b', fontSize: '0.84rem' }}>
              No chats found.
            </div>
          ) : (
            chatList.map((chat) => {
              const isSelected = selectedContact?.cleanPhone === chat.cleanPhone;
              const hasPersonalAi = Boolean(chat.personalAi?.enabled);
              const isTakeover = Boolean(chat.personalAi?.manualTakeover);

              return (
                <div
                  key={chat.cleanPhone}
                  onClick={() => setSelectedContact(chat)}
                  style={{
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    cursor: 'pointer',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
                    background: isSelected ? 'rgba(37, 211, 102, 0.1)' : 'transparent',
                    borderLeft: isSelected ? '3px solid #25D366' : '3px solid transparent',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {/* Avatar */}
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      background: hasPersonalAi
                        ? 'rgba(236, 72, 153, 0.2)'
                        : chat.isVip
                        ? 'rgba(37, 211, 102, 0.2)'
                        : 'rgba(148, 163, 184, 0.15)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: hasPersonalAi ? '#ec4899' : chat.isVip ? '#25D366' : '#94a3b8',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      flexShrink: 0,
                    }}
                  >
                    {chat.name.charAt(0).toUpperCase()}
                  </div>

                  {/* Chat Info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                      <span
                        style={{
                          fontWeight: 600,
                          fontSize: '0.88rem',
                          color: '#f8fafc',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {chat.name}
                      </span>
                      <span style={{ fontSize: '0.7rem', color: '#64748b', flexShrink: 0 }}>
                        {new Date(chat.lastTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          fontSize: '0.78rem',
                          color: '#94a3b8',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          flex: 1,
                        }}
                      >
                        {chat.lastMessage || chat.phoneNumber}
                      </span>

                      {/* Status Badges */}
                      {isTakeover ? (
                        <span style={{ fontSize: '0.65rem', background: 'rgba(245, 158, 11, 0.25)', color: '#f59e0b', padding: '1px 5px', borderRadius: 6, fontWeight: 700 }}>
                          🖐️ Takeover
                        </span>
                      ) : hasPersonalAi ? (
                        <span style={{ fontSize: '0.65rem', background: 'rgba(236, 72, 153, 0.2)', color: '#ec4899', padding: '1px 5px', borderRadius: 6, fontWeight: 700 }}>
                          💖 AI
                        </span>
                      ) : chat.isVip ? (
                        <span style={{ fontSize: '0.65rem', background: 'rgba(37, 211, 102, 0.2)', color: '#25D366', padding: '1px 5px', borderRadius: 6, fontWeight: 700 }}>
                          VIP
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT PANE: WhatsApp Live Chat Window */}
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#090d16' }}>
        {selectedContact ? (
          <>
            {/* Chat Header */}
            <div
              style={{
                padding: '12px 18px',
                background: '#0f172a',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    background: isPersonalActive
                      ? 'rgba(236, 72, 153, 0.2)'
                      : 'rgba(37, 211, 102, 0.2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: isPersonalActive ? '#ec4899' : '#25D366',
                    fontWeight: 700,
                  }}
                >
                  {selectedContact.name.charAt(0).toUpperCase()}
                </div>

                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#f8fafc' }}>
                      {selectedContact.name}
                    </h4>
                    {selectedContact.isVip && (
                      <span style={{ fontSize: '0.7rem', color: '#25D366', background: 'rgba(37, 211, 102, 0.15)', padding: '1px 6px', borderRadius: 8, fontWeight: 600 }}>
                        VIP ({selectedContact.relationship})
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    {selectedContact.phoneNumber} • {isTakeoverActive ? '🖐️ Human Takeover Active' : isPersonalActive ? '💖 Personal AI Active' : '⚡ Standard Bot'}
                  </div>
                </div>
              </div>

              {/* Action Buttons in Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {selectedContact.contactId && (
                  <>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={handleToggleTakeover}
                      disabled={takeoverLoading}
                      style={{
                        background: isTakeoverActive ? 'rgba(245, 158, 11, 0.25)' : 'rgba(56, 189, 248, 0.15)',
                        color: isTakeoverActive ? '#f59e0b' : '#38bdf8',
                        borderColor: isTakeoverActive ? 'rgba(245, 158, 11, 0.4)' : 'rgba(56, 189, 248, 0.3)',
                        fontSize: '0.76rem',
                        fontWeight: 600,
                      }}
                    >
                      {isTakeoverActive ? <Play size={13} style={{ marginRight: 5 }} /> : <Pause size={13} style={{ marginRight: 5 }} />}
                      {isTakeoverActive ? 'Resume AI Reply' : 'Take Over Chat'}
                    </button>

                    <button
                      type="button"
                      className="chip-btn"
                      onClick={handleClearMemory}
                      style={{
                        background: 'rgba(239, 68, 68, 0.12)',
                        color: '#f87171',
                        borderColor: 'rgba(239, 68, 68, 0.3)',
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
            </div>

            {/* Takeover Notice Banner if active */}
            {isTakeoverActive && (
              <div
                style={{
                  padding: '8px 16px',
                  background: 'rgba(245, 158, 11, 0.15)',
                  borderBottom: '1px solid rgba(245, 158, 11, 0.3)',
                  fontSize: '0.8rem',
                  color: '#fde047',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <AlertCircle size={15} />
                <span>
                  <strong>Human Takeover Active:</strong> Automated AI responses are paused. Wasim is in full manual control of this conversation.
                </span>
              </div>
            )}

            {/* Chat Bubble Stream */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '16px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 0)',
                backgroundSize: '24px 24px',
              }}
            >
              {loadingMessages ? (
                <div style={{ textAlign: 'center', padding: 40, color: '#64748b', fontSize: '0.85rem' }}>
                  Loading chat exchange...
                </div>
              ) : chatMessages.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 40, color: '#64748b', fontSize: '0.85rem' }}>
                  No messages recorded with this contact yet. Send a message below or await incoming traffic.
                </div>
              ) : (
                chatMessages.map((msg, idx) => (
                  <React.Fragment key={msg._id || idx}>
                    {/* Incoming User Message */}
                    {msg.messageIn && (
                      <div
                        style={{
                          alignSelf: 'flex-start',
                          maxWidth: '75%',
                          background: '#1e293b',
                          borderRadius: '12px 12px 12px 2px',
                          padding: '10px 14px',
                          color: '#f8fafc',
                          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
                          border: '1px solid rgba(255, 255, 255, 0.06)',
                        }}
                      >
                        <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginBottom: 3, fontWeight: 600 }}>
                          {selectedContact.name}
                        </div>
                        <div style={{ fontSize: '0.88rem', lineHeight: 1.45 }}>{msg.messageIn}</div>
                        <div style={{ fontSize: '0.68rem', color: '#64748b', textAlign: 'right', marginTop: 4 }}>
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    )}

                    {/* Outgoing Message (Gemini AI or Manual Wasim) */}
                    {msg.messageOut && (
                      <div
                        style={{
                          alignSelf: 'flex-end',
                          maxWidth: '75%',
                          background:
                            msg.routingCategory === 'MANUAL_TAKEOVER'
                              ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
                              : 'linear-gradient(135deg, #054c44 0%, #065f46 100%)',
                          borderRadius: '12px 12px 2px 12px',
                          padding: '10px 14px',
                          color: '#f8fafc',
                          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.25)',
                          border: '1px solid rgba(37, 211, 102, 0.2)',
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
                            gap: 4,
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
                        <div style={{ fontSize: '0.88rem', lineHeight: 1.45 }}>{msg.messageOut}</div>
                        <div
                          style={{
                            fontSize: '0.68rem',
                            color: 'rgba(255, 255, 255, 0.6)',
                            textAlign: 'right',
                            marginTop: 4,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'flex-end',
                            gap: 3,
                          }}
                        >
                          <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          <CheckCheck size={13} color="#25D366" />
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Chat Footer / Manual Reply Input */}
            <form
              onSubmit={handleSendMessage}
              style={{
                padding: '12px 16px',
                background: '#0f172a',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <input
                type="text"
                placeholder={
                  isTakeoverActive
                    ? 'Type a manual reply as Wasim Khan (Human Takeover is active)...'
                    : 'Type a manual message (AI will incorporate into memory)...'
                }
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={sending}
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  borderRadius: 24,
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#f8fafc',
                  fontSize: '0.88rem',
                  outline: 'none',
                }}
              />

              <button
                type="submit"
                disabled={!inputText.trim() || sending}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  background: inputText.trim() ? '#25D366' : 'rgba(255, 255, 255, 0.1)',
                  color: inputText.trim() ? '#000' : '#64748b',
                  border: 'none',
                  cursor: inputText.trim() ? 'pointer' : 'default',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s ease',
                  flexShrink: 0,
                }}
              >
                <Send size={18} />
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
              color: '#64748b',
              gap: 12,
            }}
          >
            <MessagesSquare size={48} color="rgba(255, 255, 255, 0.1)" />
            <p style={{ margin: 0, fontSize: '0.9rem' }}>Select a conversation from the left to view messages</p>
          </div>
        )}
      </div>
    </div>
  );
}

