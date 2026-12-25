import React, { useState, useEffect, useCallback, useRef } from 'react';
import Header from './components/Header';
import StatsBar from './components/StatsBar';
import BotControls from './components/BotControls';
import MessageLogs from './components/MessageLogs';
import SimulatorModal from './components/SimulatorModal';
import SetupGuide from './components/SetupGuide';
import WhatsAppWebCard from './components/WhatsAppWebCard';
import WhitelistManager from './components/WhitelistManager';
import GeminiQuotaCard from './components/GeminiQuotaCard';
import EventDetailsModal from './components/EventDetailsModal';
import ScheduleManager from './components/ScheduleManager';
import EnvConfigModal from './components/EnvConfigModal';
import LiveAgentHandoffCard from './components/LiveAgentHandoffCard';
import CrmLeadBoard from './components/CrmLeadBoard';
import LocationManager from './components/LocationManager';
import GroupManager from './components/GroupManager';
import PersonalAiManager from './components/PersonalAiManager';
import DashboardView from './components/DashboardView';
import ConversationsView from './components/ConversationsView';
import AnalyticsView from './components/AnalyticsView';
import SettingsView from './components/SettingsView';
import PersonaTesterView from './components/PersonaTesterView';
import StartupLoader from './components/StartupLoader';
import CollapsibleSection from './components/CollapsibleSection';

import {
  LayoutDashboard,
  ShieldCheck,
  HeartHandshake,
  MessagesSquare,
  BarChart3,
  Settings,
  Sparkles,
  QrCode,
  Users,
  Tag,
  Calendar,
  Sliders,
  MessageSquare,
  HelpCircle,
  Eye,
  EyeOff,
  Layers,
  MapPin,
  Menu,
  X,
  Zap,
  RefreshCw,
  Cpu,
  Activity,
  ChevronRight,
  FlaskConical,
} from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Studio Error Boundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 40, textAlign: 'center', background: '#090d16', minHeight: '60vh', color: '#f8fafc' }}>
          <div style={{ maxWidth: 540, margin: '0 auto', padding: 24, borderRadius: 12, background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
            <h3 style={{ color: '#f87171', marginBottom: 8, fontSize: '1.1rem' }}>Studio Encountered an Issue</h3>
            <p style={{ fontSize: '0.86rem', color: '#cbd5e1', marginBottom: 16 }}>
              {this.state.error?.message || 'A render error occurred.'}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
            >
              Reload Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [settings, setSettings] = useState(null);
  const [stats, setStats] = useState(null);
  const [envStatus, setEnvStatus] = useState(null);
  const [logs, setLogs] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [serverOnline, setServerOnline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(true);

  // Active Main Tab in Sidebar
  // Options: 'DASHBOARD' | 'WHITELIST' | 'PERSONAL_AI' | 'CONVERSATIONS' | 'ANALYTICS' | 'SETTINGS'
  const [activeTab, setActiveTab] = useState('DASHBOARD');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Startup Splash Loading Animation
  const [showStartupLoader, setShowStartupLoader] = useState(true);
  const handleLoaderComplete = useCallback(() => setShowStartupLoader(false), []);

  // Modals
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isEnvModalOpen, setIsEnvModalOpen] = useState(false);
  const [selectedStatTab, setSelectedStatTab] = useState('ALL');

  const isUpdatingRef = useRef(false);

  // Handle stat card click to open details modal
  const handleStatCardClick = (filterKey) => {
    setSelectedStatTab(filterKey);
    setIsEventModalOpen(true);
  };

  // Fetch whitelist contacts
  const fetchContacts = useCallback(async () => {
    try {
      const res = await fetch('/api/whitelist');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setContacts(data.data || []);
    } catch (err) {
      console.error('Failed to load whitelist contacts:', err);
    }
  }, []);

  // Fetch settings & statistics
  const fetchSettings = useCallback(async () => {
    if (isUpdatingRef.current) return null;
    try {
      const res = await fetch('/api/settings');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!isUpdatingRef.current) {
        setSettings(data.settings);
        setStats(data.stats);
        setEnvStatus(data.envStatus);
        setServerOnline(true);
      }
      return data;
    } catch (err) {
      console.error('Failed to load settings:', err);
      setServerOnline(false);
      return null;
    }
  }, []);

  // Fetch message logs
  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch('/api/logs?limit=50');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setLogs(data.logs || []);
    } catch (err) {
      console.error('Failed to load logs:', err);
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  // Combined refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchSettings(), fetchLogs(), fetchContacts()]);
    setRefreshing(false);
  };

  // Initial load and periodic polling
  useEffect(() => {
    handleRefresh();
    const interval = setInterval(() => {
      fetchLogs();
      fetchSettings();
      fetchContacts();
    }, 6000);
    return () => clearInterval(interval);
  }, [fetchSettings, fetchLogs, fetchContacts]);

  // Update settings handler
  const handleUpdateSettings = async (newSettings) => {
    isUpdatingRef.current = true;
    setUpdating(true);
    setSettings((prev) => ({ ...(prev || {}), ...newSettings }));
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSettings),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSettings(data.settings);
      return true;
    } catch (err) {
      console.error('Failed to update settings:', err);
      alert('Error updating settings: ' + err.message);
      return false;
    } finally {
      setUpdating(false);
      setTimeout(() => {
        isUpdatingRef.current = false;
      }, 1000);
    }
  };

  // Clear all logs handler
  const handleClearLogs = async () => {
    if (!window.confirm('Are you sure you want to clear all message logs from MongoDB?')) {
      return;
    }
    try {
      await fetch('/api/logs', { method: 'DELETE' });
      setLogs([]);
      fetchSettings();
    } catch (err) {
      console.error('Failed to clear logs:', err);
      alert('Failed to clear logs: ' + err.message);
    }
  };

  // Instant Strict Whitelist Mode master toggle handler
  const handleToggleStrictWhitelist = async () => {
    const nextVal = !(settings?.strictWhitelistMode ?? false);
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            strictWhitelistMode: nextVal,
            ...(nextVal ? { autoReplyAll: false } : { personalAiOnlyMode: false }),
          }
        : prev
    );
    await handleUpdateSettings({
      strictWhitelistMode: nextVal,
      ...(nextVal ? { autoReplyAll: false } : { personalAiOnlyMode: false }),
    });
  };

  // Instant Personal AI Mode master toggle handler
  const handleTogglePersonalAiMode = async () => {
    const nextVal = !(settings?.personalAiOnlyMode ?? false);
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            personalAiOnlyMode: nextVal,
            ...(nextVal ? { strictWhitelistMode: true, autoReplyAll: false } : {}),
          }
        : prev
    );
    await handleUpdateSettings({
      personalAiOnlyMode: nextVal,
      ...(nextVal ? { strictWhitelistMode: true, autoReplyAll: false } : {}),
    });
  };

  // Instant Auto-Reply All master toggle handler
  const handleToggleAutoReplyAll = async () => {
    const currentVal = settings?.autoReplyAll ?? false;
    const nextVal = !currentVal;
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            autoReplyAll: nextVal,
            ...(nextVal ? { strictWhitelistMode: false, personalAiOnlyMode: false } : {}),
          }
        : prev
    );
    await handleUpdateSettings({
      autoReplyAll: nextVal,
      ...(nextVal ? { strictWhitelistMode: false, personalAiOnlyMode: false } : {}),
    });
  };

  // Instant WhatsApp Group Auto-Reply toggle handler
  const handleToggleGroupAutoReply = async () => {
    const currentVal = settings?.groupAutoReplyEnabled ?? false;
    const nextVal = !currentVal;
    setSettings((prev) => (prev ? { ...prev, groupAutoReplyEnabled: nextVal } : prev));
    await handleUpdateSettings({ groupAutoReplyEnabled: nextVal });
  };

  const personalAiActiveCount = contacts.filter((c) => c.personalAi?.enabled).length;

  return (
    <div className="studio-app-shell">
      {showStartupLoader && (
        <StartupLoader
          onComplete={handleLoaderComplete}
          isReady={serverOnline || !refreshing}
          startPercent={10}
          stepIntervalMs={95}
          readyDwellMs={900}
          exitTransitionMs={620}
        />
      )}
      {/* Mobile Backdrop */}
      {isMobileSidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setIsMobileSidebarOpen(false)} />
      )}

      {/* SIDEBAR NAVIGATION */}
      <aside className={`studio-sidebar ${isMobileSidebarOpen ? 'open' : ''}`}>
        {/* Sidebar Brand Header */}
        <div className="studio-sidebar-header">
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'linear-gradient(135deg, rgba(37, 211, 102, 0.25) 0%, rgba(18, 140, 126, 0.4) 100%)',
              border: '1px solid rgba(37, 211, 102, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#25D366',
              boxShadow: '0 0 15px rgba(37, 211, 102, 0.25)',
            }}
          >
            <Sparkles size={20} />
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontWeight: 800, fontSize: '0.98rem', color: '#f8fafc', letterSpacing: '-0.02em' }}>
                WhatsApp AI
              </span>
              <span
                style={{
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  padding: '1px 6px',
                  borderRadius: 6,
                  background: 'rgba(37, 211, 102, 0.2)',
                  color: '#25D366',
                }}
              >
                PRO
              </span>
            </div>
            <div style={{ fontSize: '0.74rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: 5 }}>
              <span
                style={{
                  display: 'inline-block',
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  background: serverOnline ? '#25D366' : '#f87171',
                }}
              />
              {serverOnline ? 'Connected' : 'Offline'}
            </div>
          </div>
        </div>

        {/* 6 Required Sidebar Navigation Items */}
        <nav className="studio-sidebar-nav" aria-label="Main Navigation">
          <div className="studio-nav-section-label">Command Center</div>

          {/* 1. Dashboard */}
          <button
            type="button"
            className={`studio-nav-item ${activeTab === 'DASHBOARD' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('DASHBOARD');
              setIsMobileSidebarOpen(false);
            }}
          >
            <div className="studio-nav-item-left">
              <LayoutDashboard size={18} />
              <span>Dashboard</span>
            </div>
          </button>

          {/* 2. VIP Whitelist */}
          <button
            type="button"
            className={`studio-nav-item ${activeTab === 'WHITELIST' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('WHITELIST');
              setIsMobileSidebarOpen(false);
            }}
          >
            <div className="studio-nav-item-left">
              <ShieldCheck size={18} />
              <span>VIP Whitelist</span>
            </div>
            {contacts.length > 0 && (
              <span
                className={activeTab === 'WHITELIST' ? 'pro-badge pro-badge-emerald' : 'pro-badge pro-badge-neutral'}
                style={{ padding: '2px 7px', fontSize: '0.68rem' }}
              >
                {contacts.length}
              </span>
            )}
          </button>

          <div className="studio-nav-section-label">AI &amp; Messaging</div>

          {/* 3. Personal Conversation AI */}
          <button
            type="button"
            className={`studio-nav-item ${activeTab === 'PERSONAL_AI' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('PERSONAL_AI');
              setIsMobileSidebarOpen(false);
            }}
          >
            <div className="studio-nav-item-left">
              <HeartHandshake size={18} color={activeTab === 'PERSONAL_AI' ? '#ec4899' : '#94a3b8'} />
              <span>Personal AI</span>
            </div>
            {personalAiActiveCount > 0 && (
              <span className="pro-badge pro-badge-pink" style={{ padding: '2px 7px', fontSize: '0.68rem' }}>
                {personalAiActiveCount}
              </span>
            )}
          </button>

          {/* 4. Conversations (Live WhatsApp Chat) */}
          <button
            type="button"
            className={`studio-nav-item ${activeTab === 'CONVERSATIONS' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('CONVERSATIONS');
              setIsMobileSidebarOpen(false);
            }}
          >
            <div className="studio-nav-item-left">
              <MessagesSquare size={18} />
              <span>Conversations</span>
            </div>
            <span className="pro-badge pro-badge-cyan" style={{ padding: '2px 7px', fontSize: '0.64rem' }}>
              Live
            </span>
          </button>

          {/* 4b. Persona Reply Tester */}
          <button
            type="button"
            className={`studio-nav-item ${activeTab === 'PERSONA_TESTER' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('PERSONA_TESTER');
              setIsMobileSidebarOpen(false);
            }}
          >
            <div className="studio-nav-item-left">
              <FlaskConical size={18} />
              <span>Persona Tester</span>
            </div>
            <span className="pro-badge pro-badge-violet" style={{ padding: '2px 7px', fontSize: '0.64rem' }}>
              Test
            </span>
          </button>

          <div className="studio-nav-section-label">System</div>

          {/* 5. Analytics */}
          <button
            type="button"
            className={`studio-nav-item ${activeTab === 'ANALYTICS' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('ANALYTICS');
              setIsMobileSidebarOpen(false);
            }}
          >
            <div className="studio-nav-item-left">
              <BarChart3 size={18} />
              <span>Analytics</span>
            </div>
          </button>

          {/* 6. Settings */}
          <button
            type="button"
            className={`studio-nav-item ${activeTab === 'SETTINGS' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('SETTINGS');
              setIsMobileSidebarOpen(false);
            }}
          >
            <div className="studio-nav-item-left">
              <Settings size={18} />
              <span>Settings</span>
            </div>
          </button>
        </nav>

        {/* Sidebar Footer with Quick Actions */}
        <div className="studio-sidebar-footer">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              type="button"
              className="chip-btn"
              onClick={() => {
                setIsSimulatorOpen(true);
                setIsMobileSidebarOpen(false);
              }}
              style={{ width: '100%', justifyContent: 'center', fontSize: '0.78rem', padding: '7px' }}
            >
              <Zap size={14} style={{ marginRight: 6 }} color="#facc15" />
              Open Simulator
            </button>

            <button
              type="button"
              className="chip-btn"
              onClick={() => {
                setIsEnvModalOpen(true);
                setIsMobileSidebarOpen(false);
              }}
              style={{ width: '100%', justifyContent: 'center', fontSize: '0.78rem', padding: '7px' }}
            >
              <Cpu size={14} style={{ marginRight: 6 }} color="#38bdf8" />
              API Key Config
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN VIEWPORT */}
      <main className="studio-main-viewport">
        {/* Top Navbar */}
        <header className="studio-topbar">
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <button
              type="button"
              className="mobile-toggle-btn"
              onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
            >
              {isMobileSidebarOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <div>
              <h1 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#f8fafc' }}>
                {activeTab === 'DASHBOARD' && 'Dashboard'}
                {activeTab === 'WHITELIST' && 'VIP Whitelist & Access Control'}
                {activeTab === 'PERSONAL_AI' && 'Personal Conversation AI'}
                {activeTab === 'CONVERSATIONS' && 'Live WhatsApp Conversations'}
                {activeTab === 'PERSONA_TESTER' && 'AI Persona Reply Tester'}
                {activeTab === 'ANALYTICS' && 'Analytics & Intelligence'}
                {activeTab === 'SETTINGS' && 'Studio Configuration & Tools'}
              </h1>
            </div>
          </div>

          {/* Quick Header Action Toggles */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {/* Strict Whitelist Mode Toggle */}
            <button
              type="button"
              className="chip-btn"
              onClick={handleToggleStrictWhitelist}
              disabled={updating}
              style={{
                fontSize: '0.75rem',
                padding: '5px 10px',
                background: settings?.strictWhitelistMode ? 'var(--accent-emerald-soft)' : 'rgba(255, 255, 255, 0.05)',
                color: settings?.strictWhitelistMode ? 'var(--accent-emerald)' : 'var(--text-secondary)',
                borderColor: settings?.strictWhitelistMode ? 'rgba(37, 211, 102, 0.4)' : undefined,
              }}
              title="Strict Whitelist Mode: silently drop non-VIP contacts without invoking AI"
            >
              <ShieldCheck size={12} style={{ marginRight: 4 }} />
              Strict: {settings?.strictWhitelistMode ? 'ON' : 'OFF'}
            </button>

            {/* Personal AI Only Mode Toggle */}
            <button
              type="button"
              className="chip-btn"
              onClick={handleTogglePersonalAiMode}
              disabled={updating}
              style={{
                fontSize: '0.75rem',
                padding: '5px 10px',
                background: settings?.personalAiOnlyMode ? 'var(--accent-pink-soft)' : 'rgba(255, 255, 255, 0.05)',
                color: settings?.personalAiOnlyMode ? 'var(--accent-pink)' : 'var(--text-secondary)',
                borderColor: settings?.personalAiOnlyMode ? 'rgba(236, 72, 153, 0.45)' : undefined,
              }}
              title="Personal AI Mode: route exclusively to Personal AI-enabled contacts and drop all others"
            >
              <HeartHandshake size={12} style={{ marginRight: 4 }} />
              Personal AI: {settings?.personalAiOnlyMode ? 'ON' : 'OFF'}
            </button>

            {/* Auto-Reply All Toggle */}
            <button
              type="button"
              className="chip-btn"
              onClick={handleToggleAutoReplyAll}
              disabled={updating}
              style={{
                fontSize: '0.75rem',
                padding: '5px 10px',
                background: settings?.autoReplyAll ? 'rgba(37, 211, 102, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                color: settings?.autoReplyAll ? '#25D366' : '#94a3b8',
                borderColor: settings?.autoReplyAll ? 'rgba(37, 211, 102, 0.4)' : undefined,
              }}
              title="Toggle public Auto-Reply All vs Strict Whitelist"
            >
              <Sparkles size={12} style={{ marginRight: 4 }} />
              Auto-Reply All: {settings?.autoReplyAll ? 'ON' : 'OFF'}
            </button>

            {/* Group Auto-Reply Toggle */}
            <button
              type="button"
              className="chip-btn"
              onClick={handleToggleGroupAutoReply}
              disabled={updating}
              style={{
                fontSize: '0.75rem',
                padding: '5px 10px',
                background: settings?.groupAutoReplyEnabled ? 'rgba(14, 165, 233, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                color: settings?.groupAutoReplyEnabled ? '#38bdf8' : '#94a3b8',
                borderColor: settings?.groupAutoReplyEnabled ? 'rgba(14, 165, 233, 0.4)' : undefined,
              }}
              title="Toggle WhatsApp Group Auto-replies"
            >
              <MessagesSquare size={12} style={{ marginRight: 4 }} />
              Groups: {settings?.groupAutoReplyEnabled ? 'ON' : 'OFF'}
            </button>

            {/* Refresh Button */}
            <button
              type="button"
              className="chip-btn"
              onClick={handleRefresh}
              disabled={refreshing}
              style={{ fontSize: '0.75rem', padding: '5px 10px' }}
              title="Refresh studio status"
            >
              <RefreshCw
                size={12}
                style={{
                  marginRight: 4,
                  animation: refreshing ? 'spin 1s linear infinite' : 'none',
                }}
              />
              {refreshing ? 'Refreshing' : 'Refresh'}
            </button>
          </div>
        </header>

        {/* Dynamic Screen Viewport Area */}
        <div className="studio-content-area">
          <ErrorBoundary>
          {/* VIEW 1: DASHBOARD */}
          {activeTab === 'DASHBOARD' && (
            <DashboardView
              settings={settings}
              stats={stats}
              contacts={contacts}
              logs={logs}
              serverOnline={serverOnline}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenSimulator={() => setIsSimulatorOpen(true)}
              onOpenEnvModal={() => setIsEnvModalOpen(true)}
              onRefresh={handleRefresh}
            />
          )}

          {/* VIEW 2: VIP WHITELIST */}
          {activeTab === 'WHITELIST' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div
                className="card"
                style={{
                  background: 'linear-gradient(135deg, rgba(37, 211, 102, 0.08) 0%, rgba(15, 23, 42, 0.8) 100%)',
                  borderColor: 'rgba(37, 211, 102, 0.25)',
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
                    <ShieldCheck size={24} />
                  </div>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: '#f8fafc' }}>
                      VIP Whitelist & Access Control
                    </h2>
                    <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#94a3b8' }}>
                      Manage authorized numbers, relationship personas, CRM lead scoring, and learned chat styles. Only VIP contacts can access Personal AI.
                    </p>
                  </div>
                </div>
              </div>

              <WhitelistManager
                onContactsUpdated={fetchContacts}
                settings={settings}
                onUpdateSettings={handleUpdateSettings}
              />
            </div>
          )}

          {/* VIEW 3: PERSONAL CONVERSATION AI */}
          {activeTab === 'PERSONAL_AI' && (
            <PersonalAiManager
              contacts={contacts}
              onContactsUpdated={fetchContacts}
              wasimDefaultProfile={settings?.wasimProfile}
            />
          )}

          {/* VIEW 4: CONVERSATIONS (Live WhatsApp Chat Interface) */}
          {activeTab === 'CONVERSATIONS' && (
            <ConversationsView
              contacts={contacts}
              logs={logs}
              onRefresh={handleRefresh}
            />
          )}

          {/* VIEW 4b: PERSONA REPLY TESTER */}
          {activeTab === 'PERSONA_TESTER' && (
            <PersonaTesterView
              contacts={contacts}
              onContactsUpdated={fetchContacts}
              onRefresh={handleRefresh}
            />
          )}

          {/* VIEW 5: ANALYTICS */}
          {activeTab === 'ANALYTICS' && (
            <AnalyticsView
              stats={stats}
              contacts={contacts}
              logs={logs}
            />
          )}

          {/* VIEW 6: SETTINGS (Organized tabbed & collapsible studio configuration) */}
          {activeTab === 'SETTINGS' && (
            <SettingsView
              settings={settings}
              envStatus={envStatus}
              contacts={contacts}
              logs={logs}
              updating={updating}
              onUpdateSettings={handleUpdateSettings}
              onContactsUpdated={fetchContacts}
              onRefresh={handleRefresh}
            />
          )}
          </ErrorBoundary>
        </div>
      </main>

      {/* Webhook & Gemini Simulator Modal */}
      <SimulatorModal
        isOpen={isSimulatorOpen}
        onClose={() => setIsSimulatorOpen(false)}
        allowedPhoneNumber={settings?.allowedPhoneNumber}
        onSimulationSuccess={() => {
          fetchLogs();
          fetchSettings();
        }}
      />

      {/* Event Details & Audit Log Modal (Opened when clicking stat cards) */}
      <EventDetailsModal
        isOpen={isEventModalOpen}
        onClose={() => setIsEventModalOpen(false)}
        initialTab={selectedStatTab}
        logs={logs}
        onClearLogs={handleClearLogs}
        stats={stats}
      />

      {/* Dynamic .env Upload & Gemini API Key Management Modal */}
      <EnvConfigModal
        isOpen={isEnvModalOpen}
        onClose={() => setIsEnvModalOpen(false)}
        onSuccess={() => {
          fetchSettings();
        }}
      />
    </div>
  );
}
