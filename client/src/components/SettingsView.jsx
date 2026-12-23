import React, { useState } from 'react';
import {
  Settings,
  Sliders,
  QrCode,
  ShieldCheck,
  HeartHandshake,
  Clock,
  Calendar,
  MessagesSquare,
  MapPin,
  Sparkles,
  HelpCircle,
  LayoutGrid,
  Cpu,
} from 'lucide-react';
import WhatsAppWebCard from './WhatsAppWebCard';
import BotControls from './BotControls';
import WhitelistManager from './WhitelistManager';
import PersonalAiManager from './PersonalAiManager';
import TimingAutomationPanel from './TimingAutomationPanel';
import ScheduleManager from './ScheduleManager';
import GroupManager from './GroupManager';
import LocationManager from './LocationManager';
import GeminiQuotaCard from './GeminiQuotaCard';
import SetupGuide from './SetupGuide';
import CollapsibleSection from './CollapsibleSection';

const SETTINGS_TABS = [
  { key: 'BOT_CONTROL', label: 'Bot Control', icon: Sliders, desc: 'QR connect, master bot toggle, anti-ban & profanity filter' },
  { key: 'WHITELIST', label: 'Whitelist', icon: ShieldCheck, desc: 'Strict Whitelist Mode, E.164 numbers, Auto-Reply toggles & personas' },
  { key: 'PERSONAL_AI', label: 'Personal AI', icon: HeartHandshake, desc: 'Dedicated Personal Conversation AI, Muskan mode & context memory' },
  { key: 'DELAYS', label: 'Delays & Typing', icon: Clock, desc: '3s / 5s / 15s delay tiers, jitter, 45–60 WPM typing & holiday overrides' },
  { key: 'SCHEDULE', label: 'Schedule & Outbound', icon: Calendar, desc: 'Smart priority auto-replies & scheduled outbound messaging' },
  { key: 'INTEGRATIONS', label: 'Groups & APIs', icon: Cpu, desc: 'Group auto-reply, live GPS location, Gemini quota & Cloud API guide' },
  { key: 'ALL', label: 'All Sections', icon: LayoutGrid, desc: 'View every configuration module as organized collapsible sections' },
];

export default function SettingsView({
  settings,
  envStatus,
  contacts,
  logs,
  updating,
  onUpdateSettings,
  onContactsUpdated,
  onRefresh,
}) {
  const [sectionTab, setSectionTab] = useState('BOT_CONTROL');
  const activeMeta = SETTINGS_TABS.find((t) => t.key === sectionTab) || SETTINGS_TABS[0];

  const renderBotControl = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <CollapsibleSection
        title="WhatsApp Web Direct QR Connect"
        icon={QrCode}
        storageKey="settings_qr"
        defaultOpen={true}
        subtitle="Baileys WebSocket persistent session link and live connection status"
      >
        <WhatsAppWebCard />
      </CollapsibleSection>

      <CollapsibleSection
        title="Master Bot Controls & Anti-Ban Tuning"
        icon={Sliders}
        storageKey="settings_controls"
        defaultOpen={true}
        subtitle="Master bot toggle, auto-reply rules, human typing simulation, and profanity filter"
      >
        <BotControls
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          updating={updating}
          logs={logs}
          onRefresh={onRefresh}
        />
      </CollapsibleSection>
    </div>
  );

  const renderWhitelist = () => (
    <CollapsibleSection
      title="VIP Whitelist, Strict Mode & Per-Number Auto-Reply"
      icon={ShieldCheck}
      storageKey="settings_whitelist"
      defaultOpen={true}
      subtitle="Global Strict Whitelist toggle, E.164 normalization, 4-tone persona selector & per-number switches"
    >
      <WhitelistManager
        onContactsUpdated={onContactsUpdated}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
      />
    </CollapsibleSection>
  );

  const renderPersonalAi = () => (
    <CollapsibleSection
      title="Personal Conversation AI Studio"
      icon={HeartHandshake}
      storageKey="settings_personal_ai"
      defaultOpen={true}
      subtitle="Dedicated AI personas (Love, Respectful, Angry, Casual), Muskan & Family mode, memory & takeover"
    >
      <PersonalAiManager
        contacts={contacts}
        onContactsUpdated={onContactsUpdated}
        wasimDefaultProfile={settings?.wasimProfile}
      />
    </CollapsibleSection>
  );

  const renderDelays = () => (
    <CollapsibleSection
      title="Smart Delay Timers, Typing Simulation & Holiday Overrides"
      icon={Clock}
      storageKey="settings_timing"
      defaultOpen={true}
      subtitle="3s / 5s / 15s delay tiers with jitter, 45–60 WPM typing pulses & strict holiday override precedence"
    >
      <TimingAutomationPanel
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        updating={updating}
      />
    </CollapsibleSection>
  );

  const renderSchedule = () => (
    <CollapsibleSection
      title="Smart Schedules & Autonomous Outbound Messaging"
      icon={Calendar}
      storageKey="settings_schedules"
      defaultOpen={true}
      subtitle="Predefined priority auto-replies and Date & Time direct WhatsApp outbound broadcasts"
    >
      <ScheduleManager />
    </CollapsibleSection>
  );

  const renderIntegrations = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <CollapsibleSection
        title="WhatsApp Group Auto-Reply & Selective Targeting"
        icon={MessagesSquare}
        storageKey="settings_groups"
        defaultOpen={false}
        subtitle="Group targeting scope, live groups fetcher, and prompt customizer"
      >
        <GroupManager
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          updating={updating}
          logs={logs}
        />
      </CollapsibleSection>

      <CollapsibleSection
        title="Real-Time GPS Location Tracking & Auto-Sharing"
        icon={MapPin}
        storageKey="settings_location"
        defaultOpen={false}
        subtitle="Live phone GPS tracking, native WhatsApp map pins, and smart location auto-replies"
      >
        <LocationManager />
      </CollapsibleSection>

      <CollapsibleSection
        title="Gemini Quota & Token Telemetry"
        icon={Sparkles}
        storageKey="settings_quota"
        defaultOpen={false}
        subtitle="Real-time Google Gemini API rate limits, TPM / RPM tracking, and key pool rotation"
      >
        <GeminiQuotaCard />
      </CollapsibleSection>

      <CollapsibleSection
        title="WhatsApp Cloud API Setup Guide"
        icon={HelpCircle}
        storageKey="settings_guide"
        defaultOpen={false}
        subtitle="Optional Meta Cloud API webhook verification credentials and endpoints"
      >
        <SetupGuide envStatus={envStatus} />
      </CollapsibleSection>
    </div>
  );

  return (
    <div className="pro-animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Settings Header & Navigation Tabs */}
      <div className="pro-hero-banner" style={{ padding: '20px 22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: 'var(--accent-emerald-soft)',
                border: '1px solid rgba(37, 211, 102, 0.3)',
                color: 'var(--accent-emerald)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Settings size={21} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                Studio Settings &amp; Configuration
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                {activeMeta.desc}
              </p>
            </div>
          </div>

          <span className="pro-badge pro-badge-cyan">
            {SETTINGS_TABS.length - 1} Modules Organized
          </span>
        </div>

        {/* Segmented Pill Tab Bar (21st.dev Theme Tabs inspired) */}
        <div
          role="tablist"
          aria-label="Settings sections"
          style={{
            display: 'flex',
            gap: 6,
            flexWrap: 'wrap',
            padding: 6,
            borderRadius: 14,
            background: 'rgba(6, 9, 17, 0.65)',
            border: '1px solid var(--border-hairline)',
          }}
        >
          {SETTINGS_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = sectionTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                className="persona-pill-btn"
                onClick={() => setSectionTab(tab.key)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '8px 13px',
                  borderRadius: 10,
                  fontSize: '0.8rem',
                  fontWeight: isActive ? 700 : 500,
                  cursor: 'pointer',
                  background: isActive ? 'var(--accent-emerald-soft)' : 'transparent',
                  color: isActive ? 'var(--accent-emerald)' : 'var(--text-secondary)',
                  border: isActive ? '1px solid rgba(37, 211, 102, 0.35)' : '1px solid transparent',
                  boxShadow: isActive ? '0 4px 14px rgba(37, 211, 102, 0.14)' : 'none',
                }}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Section Viewport */}
      <div key={sectionTab} className="pro-animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {sectionTab === 'BOT_CONTROL' && renderBotControl()}
        {sectionTab === 'WHITELIST' && renderWhitelist()}
        {sectionTab === 'PERSONAL_AI' && renderPersonalAi()}
        {sectionTab === 'DELAYS' && renderDelays()}
        {sectionTab === 'SCHEDULE' && renderSchedule()}
        {sectionTab === 'INTEGRATIONS' && renderIntegrations()}
        {sectionTab === 'ALL' && (
          <>
            {renderBotControl()}
            {renderWhitelist()}
            {renderPersonalAi()}
            {renderDelays()}
            {renderSchedule()}
            {renderIntegrations()}
          </>
        )}
      </div>
    </div>
  );
}
