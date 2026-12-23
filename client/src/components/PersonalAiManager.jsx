import React, { useState, useEffect, useMemo } from 'react';
import {
  Heart,
  HeartHandshake,
  UserCheck,
  ShieldCheck,
  AlertCircle,
  MessageSquare,
  RefreshCw,
  Play,
  Pause,
  Save,
  Users,
  CheckCircle2,
  Sparkles,
  Clock,
  BookOpen,
  Briefcase,
  Smile,
  Shield,
  Eye,
  Sliders,
  X,
  Plus,
  Phone,
  User,
  Search,
  Copy,
  Check,
  Database,
  ArrowRight,
  Info,
  Flame,
  GraduationCap,
  MessageCircle,
  HelpCircle,
} from 'lucide-react';

const PERSONALITY_OPTIONS = [
  {
    key: 'LOVE',
    label: 'Love & Affectionate (Warm, Romantic & Caring)',
    tag: 'Love Tone',
    desc: 'Deeply loving, tender, romantic, and emotionally warm in both Hinglish and English.',
    sample: '"Jaan, khana khaya? Apna khayal rakha karo ❤️" / "Thinking of you, always here for you."',
    icon: Heart,
    color: '#ec4899',
  },
  {
    key: 'RESPECTFUL',
    label: 'Respectful & Polite (Adab, Dignity & Courtesy)',
    tag: 'Respectful Tone',
    desc: 'Deeply courteous, dignified, polite etiquette (Tehzeeb & Adab). Strictly uses "Aap" in Hinglish and formal warmth in English.',
    sample: '"Ji bilkul, aap bataiye sab khairiyat hai?" / "Certainly, thank you for your patience."',
    icon: ShieldCheck,
    color: '#38bdf8',
  },
  {
    key: 'ANGRY',
    label: 'Angry & Stern (Blunt, Firm & Direct)',
    tag: 'Angry Tone',
    desc: 'Blunt, sharp, visibly irritated, and firm in Hinglish and English (strictly zero vulgar slurs).',
    sample: '"Seedhe point pe aao, time waste mat karo." / "Seriously? Not in the mood for games."',
    icon: Flame,
    color: '#f43f5e',
  },
  {
    key: 'CASUAL',
    label: 'Casual & Chill (Relaxed, Friendly & Banter)',
    tag: 'Casual Tone',
    desc: 'Easygoing, witty, everyday WhatsApp banter in natural Hinglish and English.',
    sample: '"Arre bhai kya scene hai? Chill maar." / "Hey, what\'s up? All good here!"',
    icon: Smile,
    color: '#25D366',
  },
  {
    key: 'RESPECTFUL_FAMILY',
    label: 'Respectful Family & Adab (Dignified & Polite)',
    tag: 'Tehzeeb & Adab',
    desc: 'Deeply courteous, polite, cultured, dignified, respectful family etiquette (Tehzeeb & Adab). Strictly uses "Aap".',
    sample: '"Jee bilkul, main theek hoon. Ghar par sab khairiyat se hain? Aap sab ki duayein hain."',
    icon: ShieldCheck,
    color: '#38bdf8',
  },
  {
    key: 'NATURAL_WASIM',
    label: 'Natural Wasim (Authentic, Grounded & Genuine)',
    tag: 'Authentic Self',
    desc: 'Grounded, warm, composed, thoughtful, calm, and genuine young Indian man texting naturally.',
    sample: '"Haan bilkul, main thoda kaam dekh raha tha abhi free hua. Aap batao, kaisa chal raha sab?"',
    icon: Smile,
    color: '#25D366',
  },
  {
    key: 'DEEP_AFFECTIONATE',
    label: 'Deep & Affectionate (Caring, Tender & Sincere)',
    tag: 'Caring & Tender',
    desc: 'Deeply caring, gentle, soft-spoken, emotionally attentive, reassuring, and affectionate.',
    sample: '"Aap bilkul fikar mat karo, main hamesha aapke saath hoon. Apna dhyan rakha karo ache se."',
    icon: Heart,
    color: '#ec4899',
  },
  {
    key: 'CALM_MATURE',
    label: 'Calm & Mature (Patient, Thoughtful & Composed)',
    tag: 'Mature & Composed',
    desc: 'Emotionally mature, patient, deeply reflective, level-headed, and understanding problem solver.',
    sample: '"Main samajh sakta hoon. Thoda waqt lete hain aur araam se baat kar ke hal nikaalenge."',
    icon: UserCheck,
    color: '#a855f7',
  },
  {
    key: 'CUSTOM',
    label: 'Custom Defined Personality',
    tag: 'User Defined',
    desc: 'Define custom personality traits and specific conversational instructions.',
    sample: '"Custom tone customized exactly as specified in your custom directives."',
    icon: Sliders,
    color: '#f59e0b',
  },
];

const MUSKAN_FAMILY_ROLES = [
  { key: 'MUSKAN', label: 'Muskan Herself (Direct Conversation)' },
  { key: 'MUSKAN_BROTHER', label: "Muskan's Brother (Respectful Brother-to-Brother Dialogue)" },
  { key: 'MUSKAN_FAMILY', label: "Muskan's Family Member (Parents / Siblings / Relatives)" },
  { key: 'MUTUAL_FRIEND', label: 'Mutual Friend / Well-wisher' },
  { key: 'OTHER', label: 'Other Connected Contact' },
];

const COMMON_RELATIONSHIPS = [
  'Special One',
  'Wife',
  'Brother',
  'Bhabhi',
  'Best Friend',
  'Friend',
  'Sister',
  'Mother',
  'Father',
  'Colleague',
  'Client / Customer',
  'Other',
];

export default function PersonalAiManager({ contacts, onContactsUpdated, wasimDefaultProfile }) {
  const safeContacts = useMemo(() => (Array.isArray(contacts) ? contacts : []), [contacts]);

  const [selectedContactId, setSelectedContactId] = useState('');
  const [activeTab, setActiveTab] = useState('PERSONA'); // 'PERSONA' | 'MUSKAN' | 'WASIM' | 'CONTEXT'
  const [searchContact, setSearchContact] = useState('');
  const [copiedPhone, setCopiedPhone] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');

  // Editable Contact Meta Fields
  const [contactName, setContactName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [relationship, setRelationship] = useState('Special One');

  // Requirement 10: Identity Mode (WASIM_ASSISTANT vs WASIM_DIRECT)
  const [identityMode, setIdentityMode] = useState('WASIM_ASSISTANT');

  // Form State for Selected Contact
  const [enabled, setEnabled] = useState(false);
  const [personality, setPersonality] = useState('RESPECTFUL_FAMILY');
  const [customPersonality, setCustomPersonality] = useState('');
  const [conversationContext, setConversationContext] = useState('');
  const [memoryEnabled, setMemoryEnabled] = useState(true);

  // Muskan & Family Mode State (Requirements 1, 4, 8)
  const [muskanModeEnabled, setMuskanModeEnabled] = useState(false);
  const [whoIsMuskan, setWhoIsMuskan] = useState('');
  const [relationshipHistory, setRelationshipHistory] = useState('');
  const [muskanRole, setMuskanRole] = useState('MUSKAN');
  const [brotherCommunicationReason, setBrotherCommunicationReason] = useState('');
  const [muskanContextNotes, setMuskanContextNotes] = useState('');

  // Wasim Context (Requirements 2, 3, 4)
  const [careerSituation, setCareerSituation] = useState('');
  const [educationBackground, setEducationBackground] = useState('');
  const [intentionsAndFeelings, setIntentionsAndFeelings] = useState('');
  const [personalBackground, setPersonalBackground] = useState('');
  const [communicationReason, setCommunicationReason] = useState('');

  // Custom Instructions & Knowledge Base (Requirements 5, 8, 9)
  const [customInstructions, setCustomInstructions] = useState('');
  const [knowledgeBase, setKnowledgeBase] = useState('');

  // Takeover & Monitoring State
  const [manualTakeover, setManualTakeover] = useState(false);
  const [takeoverLoading, setTakeoverLoading] = useState(false);
  const [isMonitorModalOpen, setIsMonitorModalOpen] = useState(false);
  const [monitorLogs, setMonitorLogs] = useState([]);
  const [loadingMonitor, setLoadingMonitor] = useState(false);

  // Quick Add VIP Contact Modal State
  const [isAddVipModalOpen, setIsAddVipModalOpen] = useState(false);
  const [newVipPhone, setNewVipPhone] = useState('');
  const [newVipName, setNewVipName] = useState('');
  const [newVipRel, setNewVipRel] = useState('Special One');
  const [addingVip, setAddingVip] = useState(false);

  // Active Contact Object
  const selectedContact = safeContacts.find((c) => c._id === selectedContactId) || null;

  // Filtered contacts list
  const filteredContacts = useMemo(() => {
    if (!searchContact.trim()) return safeContacts;
    const q = searchContact.toLowerCase();
    return safeContacts.filter(
      (c) =>
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.phoneNumber && c.phoneNumber.includes(q)) ||
        (c.relationship && c.relationship.toLowerCase().includes(q))
    );
  }, [safeContacts, searchContact]);

  // Auto-select first contact if none selected
  useEffect(() => {
    if (!selectedContactId && safeContacts.length > 0) {
      setSelectedContactId(safeContacts[0]._id);
    }
  }, [safeContacts, selectedContactId]);

  // Load contact data into form whenever selectedContact changes
  useEffect(() => {
    if (!selectedContact) return;

    setContactName(selectedContact.name || '');
    setPhoneNumber(selectedContact.phoneNumber || '');
    setRelationship(selectedContact.relationship || 'Special One');

    const pAi = selectedContact.personalAi || {};
    setEnabled(Boolean(pAi.enabled));
    setIdentityMode(pAi.identityMode || 'WASIM_ASSISTANT');
    setPersonality(pAi.personality || 'RESPECTFUL_FAMILY');
    setCustomPersonality(pAi.customPersonality || '');
    setConversationContext(pAi.conversationContext || '');
    setMemoryEnabled(pAi.memoryEnabled !== undefined ? Boolean(pAi.memoryEnabled) : true);

    // Muskan Mode (Requirements 1, 4, 8)
    const mf = pAi.muskanFamilyMode || {};
    setMuskanModeEnabled(Boolean(mf.enabled));
    setWhoIsMuskan(
      mf.whoIsMuskan !== undefined && mf.whoIsMuskan !== ''
        ? mf.whoIsMuskan
        : wasimDefaultProfile?.whoIsMuskan ||
            'Muskan is a deeply respected, special and cherished person in Wasim Khan\'s life, valued for her high character, goodness, and mutual relationship history.'
    );
    setRelationshipHistory(
      mf.relationshipHistory !== undefined && mf.relationshipHistory !== ''
        ? mf.relationshipHistory
        : wasimDefaultProfile?.relationshipHistory ||
            'A meaningful history built on mutual respect, deep care, shared understanding, and genuine emotional connection over time.'
    );
    setMuskanRole(mf.familyRole || 'MUSKAN');
    setBrotherCommunicationReason(
      mf.brotherCommunicationReason !== undefined && mf.brotherCommunicationReason !== ''
        ? mf.brotherCommunicationReason
        : wasimDefaultProfile?.communicationReason ||
            'To establish open, respectful communication with Muskan\'s brother and family, clarifying Wasim\'s genuine intentions, building mutual trust, and seeking their blessings with dignity.'
    );
    setMuskanContextNotes(mf.contextNotes || '');

    // Wasim Profile Context (Requirements 2, 3, 4)
    const wc = pAi.wasimContext || {};
    setCareerSituation(
      wc.careerSituation !== undefined && wc.careerSituation !== ''
        ? wc.careerSituation
        : wasimDefaultProfile?.careerSituation ||
            'Software Engineer and Technology Professional, focused on career stability, professional excellence, and future growth.'
    );
    setEducationBackground(
      wc.educationBackground !== undefined && wc.educationBackground !== ''
        ? wc.educationBackground
        : wasimDefaultProfile?.educationBackground ||
            'Computer Science & Engineering graduate with strong technical problem-solving capabilities.'
    );
    setIntentionsAndFeelings(
      wc.intentionsAndFeelings !== undefined && wc.intentionsAndFeelings !== ''
        ? wc.intentionsAndFeelings
        : wasimDefaultProfile?.intentionsAndFeelings ||
            'Genuine, honest, and caring feelings with maturity, respect, and serious long-term intentions.'
    );
    setPersonalBackground(
      wc.personalBackground !== undefined && wc.personalBackground !== ''
        ? wc.personalBackground
        : wasimDefaultProfile?.personalBackground ||
            'From a respectable family with deep values of honesty, moral integrity, adab, family honor, and loyalty.'
    );
    setCommunicationReason(
      wc.communicationReason !== undefined && wc.communicationReason !== ''
        ? wc.communicationReason
        : wasimDefaultProfile?.communicationReason ||
            'To establish a respectful bridge of communication with Muskan and her family, clarifying Wasim\'s genuine intentions with dignity.'
    );

    setCustomInstructions(pAi.customInstructions || '');
    setKnowledgeBase(pAi.knowledgeBase || '');
    setManualTakeover(Boolean(pAi.manualTakeover));

    setSaveSuccess('');
    setSaveError('');
  }, [selectedContact, wasimDefaultProfile]);

  // Copy Phone Helper
  const handleCopyPhone = () => {
    if (!phoneNumber) return;
    navigator.clipboard.writeText(phoneNumber);
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  // Save Personal AI Settings
  const handleSaveSettings = async (overrideEnabled = null) => {
    if (!selectedContact) return;

    setSaving(true);
    setSaveSuccess('');
    setSaveError('');

    const targetEnabled = overrideEnabled !== null ? overrideEnabled : enabled;

    const payload = {
      enabled: targetEnabled,
      identityMode,
      personality,
      customPersonality,
      conversationContext,
      memoryEnabled,
      muskanFamilyMode: {
        enabled: muskanModeEnabled,
        whoIsMuskan,
        relationshipHistory,
        familyRole: muskanRole,
        brotherCommunicationReason,
        contextNotes: muskanContextNotes,
      },
      wasimContext: {
        careerSituation,
        educationBackground,
        intentionsAndFeelings,
        personalBackground,
        communicationReason,
      },
      customInstructions,
      knowledgeBase,
    };

    try {
      const res = await fetch(`/api/whitelist/${selectedContact._id}/personal-ai`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save settings.');
      }

      setSaveSuccess(
        targetEnabled
          ? `🎉 Personal Conversation AI ACTIVATED for ${selectedContact.name || selectedContact.phoneNumber}!`
          : `Personal AI configuration saved for ${selectedContact.name || selectedContact.phoneNumber}.`
      );
      if (overrideEnabled !== null) {
        setEnabled(overrideEnabled);
      }
      if (typeof onContactsUpdated === 'function') {
        onContactsUpdated();
      }
      setTimeout(() => setSaveSuccess(''), 5000);
    } catch (err) {
      console.error('Error saving personal AI settings:', err);
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Add new Contact directly to VIP Whitelist
  const handleCreateVipContact = async (e) => {
    e?.preventDefault();
    if (!newVipPhone.trim()) {
      alert('Please enter a valid WhatsApp phone number.');
      return;
    }

    setAddingVip(true);
    try {
      const res = await fetch('/api/whitelist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: newVipPhone.trim(),
          name: newVipName.trim(),
          relationship: newVipRel,
          persona: 'AUTO',
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to add contact to VIP Whitelist.');
      }

      setIsAddVipModalOpen(false);
      setNewVipPhone('');
      setNewVipName('');
      if (typeof onContactsUpdated === 'function') {
        await onContactsUpdated();
      }
      if (data.data?._id) {
        setSelectedContactId(data.data._id);
      }
    } catch (err) {
      console.error('Add VIP error:', err);
      alert('Failed to add contact: ' + err.message);
    } finally {
      setAddingVip(false);
    }
  };

  // Toggle Human Manual Takeover
  const handleToggleTakeover = async () => {
    if (!selectedContact) return;

    setTakeoverLoading(true);
    const nextState = !manualTakeover;

    try {
      const res = await fetch(`/api/whitelist/${selectedContact._id}/personal-ai/takeover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          takeover: nextState,
          reason: nextState ? 'Manual human takeover by Wasim' : '',
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to toggle takeover.');
      }

      setManualTakeover(nextState);
      setSaveSuccess(
        nextState
          ? `🖐️ Human Takeover ACTIVE! AI paused for ${selectedContact.name || selectedContact.phoneNumber}. Wasim can chat directly.`
          : `✨ AI Resumed! AI responses are active again for ${selectedContact.name || selectedContact.phoneNumber}.`
      );
      if (typeof onContactsUpdated === 'function') {
        onContactsUpdated();
      }
      setTimeout(() => setSaveSuccess(''), 5000);
    } catch (err) {
      console.error('Error toggling takeover:', err);
      alert('Error updating takeover: ' + err.message);
    } finally {
      setTakeoverLoading(false);
    }
  };

  // Clear / Reset Conversation Memory
  const handleResetMemory = async () => {
    if (!selectedContact) return;

    const contactLabel = selectedContact.name || selectedContact.phoneNumber;
    if (
      !window.confirm(
        `Are you sure you want to reset the conversation memory for ${contactLabel}? Multi-turn context will be cleared, while your AI persona settings remain intact.`
      )
    ) {
      return;
    }

    try {
      const res = await fetch(`/api/whitelist/${selectedContact._id}/personal-ai/memory`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to reset memory.');
      }

      alert(`Conversation memory successfully cleared for ${contactLabel}!`);
    } catch (err) {
      console.error('Error clearing memory:', err);
      alert('Error clearing memory: ' + err.message);
    }
  };

  // Fetch Live Monitoring Logs
  const handleOpenMonitor = async () => {
    if (!selectedContact) return;
    setIsMonitorModalOpen(true);
    setLoadingMonitor(true);

    try {
      const res = await fetch(`/api/whitelist/${selectedContact._id}/personal-ai/messages`);
      const data = await res.json();
      if (data.success) {
        setMonitorLogs(data.logs || []);
        if (data.isHandedOff !== undefined) {
          setManualTakeover(data.isHandedOff);
        }
      }
    } catch (err) {
      console.error('Failed to load monitoring messages:', err);
    } finally {
      setLoadingMonitor(false);
    }
  };

  return (
    <div className="personal-ai-wrapper">
      {/* 1. HERO HEADER WITH STATS */}
      <div className="personal-header-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 16,
                background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.3) 0%, rgba(37, 211, 102, 0.2) 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ec4899',
                boxShadow: '0 0 20px rgba(236, 72, 153, 0.3)',
                border: '1px solid rgba(236, 72, 153, 0.4)',
              }}
            >
              <HeartHandshake size={28} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <h2 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.02em' }}>
                  Personal Conversation AI
                </h2>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: 20,
                    background: 'rgba(236, 72, 153, 0.2)',
                    color: '#ec4899',
                    border: '1px solid rgba(236, 72, 153, 0.35)',
                  }}
                >
                  WASIM KHAN PERSONAL SUITE
                </span>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: '#94a3b8' }}>
                Dedicated, context-aware Hinglish AI communicating warmly on Wasim's behalf for authorized VIP contacts.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setIsAddVipModalOpen(true)}
              style={{
                fontSize: '0.84rem',
                padding: '9px 18px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: 'linear-gradient(135deg, #25D366 0%, #10b981 100%)',
                boxShadow: '0 4px 14px rgba(37, 211, 102, 0.3)',
              }}
            >
              <Plus size={16} />
              Add VIP Contact
            </button>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 14px',
                borderRadius: 12,
                fontSize: '0.78rem',
                fontWeight: 600,
                background: 'rgba(37, 211, 102, 0.1)',
                color: '#25D366',
                border: '1px solid rgba(37, 211, 102, 0.25)',
              }}
            >
              <ShieldCheck size={15} />
              VIP Whitelist Enforced
            </div>
          </div>
        </div>
      </div>

      {/* 2. VIP CONTACT SELECTOR RAIL */}
      <div className="card" style={{ padding: '18px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={18} color="#25D366" />
            <span style={{ fontSize: '0.96rem', fontWeight: 700, color: '#f8fafc' }}>
              Select Authorized VIP Contact
            </span>
            <span
              style={{
                fontSize: '0.72rem',
                padding: '2px 8px',
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#cbd5e1',
                fontWeight: 600,
              }}
            >
              {safeContacts.length} Total
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', maxWidth: 300 }}>
            <div style={{ position: 'relative', width: '100%' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
              <input
                type="text"
                className="input"
                placeholder="Search contact or number..."
                value={searchContact}
                onChange={(e) => setSearchContact(e.target.value)}
                style={{ width: '100%', paddingLeft: 30, fontSize: '0.8rem', paddingBlock: '6px' }}
              />
            </div>
          </div>
        </div>

        {safeContacts.length === 0 ? (
          <div
            style={{
              padding: '28px 20px',
              textAlign: 'center',
              background: 'rgba(255, 255, 255, 0.02)',
              borderRadius: 12,
              border: '1px dashed rgba(255, 255, 255, 0.12)',
            }}
          >
            <AlertCircle size={32} color="#f59e0b" style={{ margin: '0 auto 10px' }} />
            <p style={{ margin: 0, fontSize: '0.95rem', color: '#f8fafc', fontWeight: 600 }}>
              No Contacts in VIP Whitelist Yet
            </p>
            <p style={{ margin: '6px auto 16px', maxWidth: 460, fontSize: '0.82rem', color: '#94a3b8' }}>
              Only contacts authorized in the VIP Whitelist can have Personal AI activated. Click below to add your first VIP number.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setIsAddVipModalOpen(true)}
              style={{ fontSize: '0.85rem' }}
            >
              <Plus size={15} style={{ marginRight: 6 }} />
              Add WhatsApp VIP Contact
            </button>
          </div>
        ) : (
          <div className="contact-pill-rail">
            {filteredContacts.map((c) => {
              const isSelected = c._id === selectedContactId;
              const isAiActive = Boolean(c.personalAi?.enabled);
              const isTakeover = Boolean(c.personalAi?.manualTakeover);
              const isMuskanMode = Boolean(c.personalAi?.muskanFamilyMode?.enabled);

              return (
                <button
                  type="button"
                  key={c._id}
                  className={`contact-card-btn ${isSelected ? 'active' : ''} ${isMuskanMode ? 'muskan-active' : ''}`}
                  onClick={() => setSelectedContactId(c._id)}
                >
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      background: isMuskanMode
                        ? 'rgba(236, 72, 153, 0.25)'
                        : isAiActive
                        ? 'rgba(37, 211, 102, 0.2)'
                        : 'rgba(255, 255, 255, 0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isMuskanMode ? '#ec4899' : isAiActive ? '#25D366' : '#94a3b8',
                      fontWeight: 700,
                      fontSize: '0.95rem',
                      border: isSelected
                        ? `1.5px solid ${isMuskanMode ? '#ec4899' : '#25D366'}`
                        : '1px solid transparent',
                    }}
                  >
                    {(c.name || c.relationship || 'C').charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: '0.88rem', color: isSelected ? '#f8fafc' : '#e2e8f0' }}>
                        {c.name || c.relationship}
                      </span>
                      {isMuskanMode && <span style={{ fontSize: '0.7rem' }}>💖</span>}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 2 }}>
                      {c.phoneNumber}
                    </div>
                  </div>

                  {/* Status Badges */}
                  <div style={{ marginLeft: 6 }}>
                    {isTakeover ? (
                      <span
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: 8,
                          background: 'rgba(245, 158, 11, 0.2)',
                          color: '#f59e0b',
                          border: '1px solid rgba(245, 158, 11, 0.3)',
                        }}
                      >
                        🖐️ Takeover
                      </span>
                    ) : isAiActive ? (
                      <span
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: 8,
                          background: 'rgba(37, 211, 102, 0.2)',
                          color: '#25D366',
                          border: '1px solid rgba(37, 211, 102, 0.3)',
                        }}
                      >
                        ● Active
                      </span>
                    ) : (
                      <span
                        style={{
                          fontSize: '0.68rem',
                          padding: '2px 6px',
                          borderRadius: 8,
                          background: 'rgba(255, 255, 255, 0.05)',
                          color: '#94a3b8',
                        }}
                      >
                        Off
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. SELECTED CONTACT COMMAND BAR */}
      {selectedContact && (
        <div
          className="card"
          style={{
            background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(9, 13, 22, 0.95) 100%)',
            borderColor: enabled ? 'rgba(37, 211, 102, 0.3)' : 'rgba(255, 255, 255, 0.1)',
            padding: '20px 24px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
            {/* Contact Meta Info */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  background: enabled ? 'rgba(37, 211, 102, 0.2)' : 'rgba(148, 163, 184, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: enabled ? '#25D366' : '#94a3b8',
                  fontSize: '1.2rem',
                  fontWeight: 800,
                  border: `2px solid ${enabled ? '#25D366' : 'rgba(255, 255, 255, 0.1)'}`,
                  boxShadow: enabled ? '0 0 15px rgba(37, 211, 102, 0.3)' : 'none',
                }}
              >
                {(selectedContact.name || selectedContact.relationship || 'C').charAt(0).toUpperCase()}
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#f8fafc' }}>
                    {selectedContact.name || selectedContact.relationship}
                  </h3>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: 10,
                      background: 'rgba(255, 255, 255, 0.08)',
                      color: '#cbd5e1',
                    }}
                  >
                    {relationship}
                  </span>
                  {muskanModeEnabled && (
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 10,
                        background: 'rgba(236, 72, 153, 0.2)',
                        color: '#ec4899',
                        border: '1px solid rgba(236, 72, 153, 0.35)',
                      }}
                    >
                      💖 Muskan Mode ON
                    </span>
                  )}
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: 10,
                      background: identityMode === 'WASIM_ASSISTANT' ? 'rgba(56, 189, 248, 0.15)' : 'rgba(37, 211, 102, 0.15)',
                      color: identityMode === 'WASIM_ASSISTANT' ? '#38bdf8' : '#25D366',
                    }}
                  >
                    {identityMode === 'WASIM_ASSISTANT' ? '🤖 Assistant Mode' : '👤 Direct Persona'}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                  <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontFamily: 'monospace' }}>
                    {selectedContact.phoneNumber}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPhone}
                    style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: 2 }}
                    title="Copy WhatsApp number"
                  >
                    {copiedPhone ? <Check size={13} color="#25D366" /> : <Copy size={13} />}
                  </button>
                </div>
              </div>
            </div>

            {/* Live Action Quick Buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {/* AI Enable/Disable Switch */}
              <button
                type="button"
                onClick={() => {
                  const next = !enabled;
                  setEnabled(next);
                  handleSaveSettings(next);
                }}
                disabled={saving}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '9px 18px',
                  borderRadius: 24,
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: 'none',
                  background: enabled ? 'rgba(37, 211, 102, 0.2)' : 'rgba(255, 255, 255, 0.06)',
                  color: enabled ? '#25D366' : '#94a3b8',
                  boxShadow: enabled ? '0 0 12px rgba(37, 211, 102, 0.25)' : 'none',
                  transition: 'all 0.2s ease',
                }}
              >
                {enabled ? <CheckCircle2 size={16} /> : <Pause size={16} />}
                {enabled ? 'Personal AI: ACTIVE' : 'Personal AI: OFF'}
              </button>

              {/* Takeover Toggle */}
              <button
                type="button"
                onClick={handleToggleTakeover}
                disabled={takeoverLoading}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '9px 16px',
                  borderRadius: 24,
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: 'none',
                  background: manualTakeover ? 'rgba(245, 158, 11, 0.25)' : 'rgba(56, 189, 248, 0.12)',
                  color: manualTakeover ? '#f59e0b' : '#38bdf8',
                  boxShadow: manualTakeover ? '0 0 14px rgba(245, 158, 11, 0.3)' : 'none',
                  transition: 'all 0.2s ease',
                }}
              >
                {manualTakeover ? <Pause size={16} /> : <Play size={16} />}
                {manualTakeover ? 'Human Takeover ACTIVE' : 'Take Over Chat'}
              </button>

              {/* Monitor Modal Button */}
              <button
                type="button"
                className="chip-btn"
                onClick={handleOpenMonitor}
                style={{ padding: '8px 14px', fontSize: '0.82rem' }}
                title="View real-time conversation messages"
              >
                <Eye size={15} style={{ marginRight: 6 }} color="#38bdf8" />
                Live Monitor
              </button>

              {/* Reset Memory Button */}
              <button
                type="button"
                className="chip-btn"
                onClick={handleResetMemory}
                style={{ padding: '8px 14px', fontSize: '0.82rem', borderColor: 'rgba(239, 68, 68, 0.3)', color: '#f87171' }}
                title="Clear conversation context memory"
              >
                <RefreshCw size={14} style={{ marginRight: 6 }} />
                Clear Memory
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. NOTIFICATIONS */}
      {saveSuccess && (
        <div
          style={{
            padding: '12px 18px',
            borderRadius: 12,
            background: 'rgba(37, 211, 102, 0.15)',
            color: '#25D366',
            border: '1px solid rgba(37, 211, 102, 0.35)',
            fontSize: '0.88rem',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            animation: 'fadeIn 0.3s ease',
          }}
        >
          <CheckCircle2 size={18} />
          <span style={{ fontWeight: 600 }}>{saveSuccess}</span>
        </div>
      )}

      {saveError && (
        <div
          style={{
            padding: '12px 18px',
            borderRadius: 12,
            background: 'rgba(239, 68, 68, 0.15)',
            color: '#f87171',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            fontSize: '0.88rem',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <AlertCircle size={18} />
          <span>{saveError}</span>
        </div>
      )}

      {/* 5. MODERN STUDIO TABS */}
      {selectedContact && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="studio-tabs-bar">
            <button
              type="button"
              className={`studio-tab-btn ${activeTab === 'PERSONA' ? 'active' : ''}`}
              onClick={() => setActiveTab('PERSONA')}
            >
              <Sparkles size={16} />
              <span>1. AI Identity & Tone</span>
            </button>

            <button
              type="button"
              className={`studio-tab-btn tab-muskan ${activeTab === 'MUSKAN' ? 'active' : ''}`}
              onClick={() => setActiveTab('MUSKAN')}
            >
              <Heart size={16} />
              <span>2. Muskan & Family Mode</span>
              {muskanModeEnabled && (
                <span style={{ width: 7, height: 7, borderRadius: 4, background: '#ec4899', display: 'inline-block' }} />
              )}
            </button>

            <button
              type="button"
              className={`studio-tab-btn ${activeTab === 'WASIM' ? 'active' : ''}`}
              onClick={() => setActiveTab('WASIM')}
            >
              <Briefcase size={16} />
              <span>3. Wasim's Profile, Career & Education</span>
            </button>

            <button
              type="button"
              className={`studio-tab-btn ${activeTab === 'CONTEXT' ? 'active' : ''}`}
              onClick={() => setActiveTab('CONTEXT')}
            >
              <BookOpen size={16} />
              <span>4. Context, Knowledge & Memory</span>
            </button>
          </div>

          {/* TAB 1: AI IDENTITY, ROLE & TONE CONFIGURATION */}
          {activeTab === 'PERSONA' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* Requirement 10: Mandatory Assistant Role / Identity Selector */}
              <div
                className="card"
                style={{
                  background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.08) 0%, rgba(15, 23, 42, 0.8) 100%)',
                  borderColor: 'rgba(56, 189, 248, 0.3)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <ShieldCheck size={20} color="#38bdf8" />
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc' }}>
                    Requirement 10: AI Assistant Identity & Role Policy
                  </h3>
                </div>
                <p style={{ margin: '0 0 16px', fontSize: '0.84rem', color: '#94a3b8' }}>
                  Define how the AI introduces itself and communicates with this authorized contact.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
                  {/* Option 1: Wasim's AI Assistant (Requirement 10 Standard) */}
                  <div
                    onClick={() => setIdentityMode('WASIM_ASSISTANT')}
                    style={{
                      padding: 16,
                      borderRadius: 12,
                      cursor: 'pointer',
                      border: `1.5px solid ${identityMode === 'WASIM_ASSISTANT' ? '#38bdf8' : 'rgba(255, 255, 255, 0.08)'}`,
                      background: identityMode === 'WASIM_ASSISTANT' ? 'rgba(56, 189, 248, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: '0.92rem', color: '#f8fafc' }}>
                        🤖 Wasim's AI Assistant (Mandatory Standard)
                      </span>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 8px', borderRadius: 8, background: 'rgba(56, 189, 248, 0.2)', color: '#38bdf8' }}>
                        Recommended
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: '#cbd5e1', lineHeight: 1.45 }}>
                      Clearly and transparently identifies itself as Wasim's personal AI assistant. Never falsely impersonates Wasim as a human, and represents his thoughts and feelings with utmost respect and transparency.
                    </p>
                  </div>

                  {/* Option 2: Direct Wasim Persona */}
                  <div
                    onClick={() => setIdentityMode('WASIM_DIRECT')}
                    style={{
                      padding: 16,
                      borderRadius: 12,
                      cursor: 'pointer',
                      border: `1.5px solid ${identityMode === 'WASIM_DIRECT' ? '#25D366' : 'rgba(255, 255, 255, 0.08)'}`,
                      background: identityMode === 'WASIM_DIRECT' ? 'rgba(37, 211, 102, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: '0.92rem', color: '#f8fafc' }}>
                        👤 Direct Wasim Persona
                      </span>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 8px', borderRadius: 8, background: 'rgba(37, 211, 102, 0.2)', color: '#25D366' }}>
                        First-Person
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: '#cbd5e1', lineHeight: 1.45 }}>
                      Communicates directly in the first person ('main', 'mera') as Wasim Khan texting on WhatsApp.
                    </p>
                  </div>
                </div>
              </div>

              {/* Contact Profile Quick Edit Bar */}
              <div className="card">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1', marginBottom: 6 }}>
                      Contact Name / Nickname:
                    </label>
                    <input
                      type="text"
                      className="input"
                      placeholder="E.g., Muskan, Jaan, Dost..."
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      style={{ width: '100%', fontSize: '0.88rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1', marginBottom: 6 }}>
                      Relationship Tag:
                    </label>
                    <select
                      className="input"
                      value={relationship}
                      onChange={(e) => setRelationship(e.target.value)}
                      style={{ width: '100%', fontSize: '0.88rem' }}
                    >
                      {COMMON_RELATIONSHIPS.map((rel) => (
                        <option key={rel} value={rel}>
                          {rel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1', marginBottom: 6 }}>
                      WhatsApp Phone Number:
                    </label>
                    <input
                      type="text"
                      className="input"
                      value={phoneNumber}
                      disabled
                      style={{ width: '100%', fontSize: '0.88rem', background: 'rgba(255, 255, 255, 0.03)', color: '#94a3b8' }}
                    />
                  </div>
                </div>
              </div>

              {/* Personality Cards with Live Sample Dialogues */}
              <div className="card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Sparkles size={18} color="#25D366" />
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc' }}>
                    Select AI Personality & Tone (Requirement 6)
                  </h3>
                </div>
                <p style={{ margin: '0 0 16px', fontSize: '0.84rem', color: '#94a3b8' }}>
                  Choose how the AI communicates warmly, affectionately, and respectfully in natural Hinglish with <strong>{selectedContact.name || selectedContact.phoneNumber}</strong>.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14 }}>
                  {PERSONALITY_OPTIONS.map((opt) => {
                    const IconComp = opt.icon;
                    const isSelected = personality === opt.key;

                    return (
                      <div
                        key={opt.key}
                        className={`persona-interactive-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => setPersonality(opt.key)}
                        style={{
                          borderColor: isSelected ? opt.color : undefined,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <div
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: 8,
                                background: `rgba(${opt.color === '#25D366' ? '37, 211, 102' : '56, 189, 248'}, 0.15)`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: opt.color,
                              }}
                            >
                              <IconComp size={18} />
                            </div>
                            <span style={{ fontWeight: 700, fontSize: '0.92rem', color: isSelected ? '#f8fafc' : '#e2e8f0' }}>
                              {opt.label.split('(')[0]}
                            </span>
                          </div>

                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: 12,
                              background: isSelected ? 'rgba(37, 211, 102, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                              color: isSelected ? '#25D366' : '#94a3b8',
                            }}
                          >
                            {opt.tag}
                          </span>
                        </div>

                        <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.45 }}>
                          {opt.desc}
                        </p>

                        {/* Live Tone Preview Sample */}
                        <div
                          className="persona-sample-bubble"
                          style={{
                            borderLeftColor: opt.color,
                          }}
                        >
                          <span style={{ fontSize: '0.72rem', color: opt.color, fontWeight: 700, display: 'block', marginBottom: 2 }}>
                            Sample WhatsApp Reply:
                          </span>
                          {opt.sample}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {personality === 'CUSTOM' && (
                  <div style={{ marginTop: 18 }}>
                    <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, color: '#f8fafc', marginBottom: 6 }}>
                      Custom Personality Traits & Directives:
                    </label>
                    <textarea
                      className="input"
                      rows={3}
                      placeholder="Specify tone, humor level, vocabulary, phrasing, and style..."
                      value={customPersonality}
                      onChange={(e) => setCustomPersonality(e.target.value)}
                      style={{ width: '100%', fontSize: '0.86rem' }}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MUSKAN & HER FAMILY DISCUSSION MODE */}
          {activeTab === 'MUSKAN' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* Mode Enable Banner */}
              <div
                className="card"
                style={{
                  background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.14) 0%, rgba(15, 23, 42, 0.9) 100%)',
                  borderColor: 'rgba(236, 72, 153, 0.35)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        background: 'rgba(236, 72, 153, 0.25)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#ec4899',
                      }}
                    >
                      <Heart size={24} />
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#f8fafc' }}>
                        Muskan & Family Conversation Mode (Requirements 1, 4, 8)
                      </h3>
                      <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: '#cbd5e1' }}>
                        Specialized conversational intelligence for discussions regarding Muskan and her family.
                      </p>
                    </div>
                  </div>

                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 10,
                      cursor: 'pointer',
                      padding: '8px 16px',
                      borderRadius: 24,
                      background: muskanModeEnabled ? 'rgba(236, 72, 153, 0.25)' : 'rgba(255, 255, 255, 0.05)',
                      border: `1px solid ${muskanModeEnabled ? '#ec4899' : 'rgba(255, 255, 255, 0.1)'}`,
                      color: muskanModeEnabled ? '#f472b6' : '#94a3b8',
                      fontWeight: 700,
                      fontSize: '0.86rem',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={muskanModeEnabled}
                      onChange={(e) => setMuskanModeEnabled(e.target.checked)}
                      style={{ width: 16, height: 16, accentColor: '#ec4899', cursor: 'pointer' }}
                    />
                    {muskanModeEnabled ? '💖 Muskan Mode ACTIVE' : 'Enable Muskan Mode'}
                  </label>
                </div>
              </div>

              {muskanModeEnabled && (
                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  {/* Requirement 1 & 8: Who is Muskan */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <label style={{ fontSize: '0.86rem', fontWeight: 700, color: '#f8fafc' }}>
                        1. Who is Muskan (Identity & Significance - Requirement 1 & 8):
                      </label>
                      <span style={{ fontSize: '0.72rem', color: '#ec4899', fontWeight: 600 }}>
                        NEVER denies knowing Muskan
                      </span>
                    </div>
                    <textarea
                      className="input"
                      rows={3}
                      placeholder="Who Muskan is to Wasim, her character, her place in his life, and her personality..."
                      value={whoIsMuskan}
                      onChange={(e) => setWhoIsMuskan(e.target.value)}
                      style={{ width: '100%', fontSize: '0.86rem' }}
                    />
                  </div>

                  {/* Requirement 1: Relationship History */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: 700, color: '#f8fafc', marginBottom: 6 }}>
                      2. Relationship History with Wasim (Milestones & Background - Requirement 1):
                    </label>
                    <textarea
                      className="input"
                      rows={3}
                      placeholder="Relationship history, milestones, emotional bond, mutual understanding, and respect built over time..."
                      value={relationshipHistory}
                      onChange={(e) => setRelationshipHistory(e.target.value)}
                      style={{ width: '100%', fontSize: '0.86rem' }}
                    />
                  </div>

                  {/* Family Role Selector */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, color: '#cbd5e1', marginBottom: 8 }}>
                      Contact's Role in Muskan's Circle:
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                      {MUSKAN_FAMILY_ROLES.map((r) => {
                        const isRole = muskanRole === r.key;
                        return (
                          <div
                            key={r.key}
                            onClick={() => setMuskanRole(r.key)}
                            style={{
                              padding: '10px 14px',
                              borderRadius: 10,
                              cursor: 'pointer',
                              background: isRole ? 'rgba(236, 72, 153, 0.18)' : 'rgba(255, 255, 255, 0.03)',
                              border: `1px solid ${isRole ? '#ec4899' : 'rgba(255, 255, 255, 0.08)'}`,
                              color: isRole ? '#f8fafc' : '#94a3b8',
                              fontWeight: isRole ? 700 : 500,
                              fontSize: '0.84rem',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            {r.label}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Requirement 4: Why Wasim Wants to Communicate with Muskan's Brother & Family */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: 700, color: '#f8fafc', marginBottom: 6 }}>
                      3. Why Wasim Wants to Communicate with Muskan's Brother & Family (Requirement 4):
                    </label>
                    <textarea
                      className="input"
                      rows={3}
                      placeholder="Why Wasim reaches out: to build mutual respect, clarify sincere intentions, honor family boundaries, address misunderstandings, and seek family blessings..."
                      value={brotherCommunicationReason}
                      onChange={(e) => setBrotherCommunicationReason(e.target.value)}
                      style={{ width: '100%', fontSize: '0.86rem' }}
                    />
                  </div>

                  {/* Sensitivity & Context Notes */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <label style={{ fontSize: '0.84rem', fontWeight: 600, color: '#cbd5e1' }}>
                        4. Specific Sensitivity Notes & Topics for this Contact:
                      </label>
                      <span style={{ fontSize: '0.72rem', color: '#ec4899' }}>Click chip to insert</span>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                      {[
                        'Family Adab & Respect',
                        'Serious Marriage Intentions',
                        'Emotional Space & Patience',
                        'Career & Stability Focus',
                        'Never Pressurize or Argue',
                      ].map((chip) => (
                        <span
                          key={chip}
                          className="helper-chip"
                          onClick={() =>
                            setMuskanContextNotes((prev) => (prev ? `${prev}\n• ${chip}` : `• ${chip}`))
                          }
                        >
                          + {chip}
                        </span>
                      ))}
                    </div>

                    <textarea
                      className="input"
                      rows={3}
                      placeholder="Specific sensitivities, preferred topics, agreed matters, tone regarding family..."
                      value={muskanContextNotes}
                      onChange={(e) => setMuskanContextNotes(e.target.value)}
                      style={{ width: '100%', fontSize: '0.86rem' }}
                    />
                  </div>

                  {/* Requirement 8, 9 & 12 Enforced Guarantee Badge */}
                  <div
                    style={{
                      padding: '14px 18px',
                      borderRadius: 12,
                      background: 'rgba(236, 72, 153, 0.08)',
                      border: '1px solid rgba(236, 72, 153, 0.25)',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 12,
                    }}
                  >
                    <ShieldCheck size={20} color="#ec4899" style={{ marginTop: 2, flexShrink: 0 }} />
                    <div style={{ fontSize: '0.82rem', color: '#fbcfe8', lineHeight: 1.55 }}>
                      <strong>Strict Ethical & Knowledge Guarantee:</strong> Gemini AI is hard-coded to:
                      <ul style={{ margin: '6px 0 0 16px', padding: 0 }}>
                        <li><strong>Never say "I don't know who Muskan is"</strong> (Req 8) — answers naturally using this knowledge.</li>
                        <li><strong>Never invent facts or make unauthorized promises on Wasim's behalf</strong> (Req 9).</li>
                        <li><strong>Never use emotional pressure or manipulation</strong> (Req 12) — respects personal space and dignity unconditionally.</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: WASIM'S PROFILE, CAREER & EDUCATION */}
          {activeTab === 'WASIM' && (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Briefcase size={18} color="#38bdf8" />
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc' }}>
                    Wasim Khan's Ground Truths, Career & Education (Requirements 2, 3, 4)
                  </h3>
                </div>
                <p style={{ margin: '0 0 16px', fontSize: '0.84rem', color: '#94a3b8' }}>
                  Gemini AI references these ground truths so answers truthfully represent Wasim Khan's real career, education, and genuine intentions.
                </p>
              </div>

              {/* Requirement 2: Feelings & Intentions */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: '0.84rem', fontWeight: 600, color: '#cbd5e1' }}>
                    1. Genuine Feelings, Intentions & Personal Circumstances (Requirement 2):
                  </label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {['Pure & Serious Intentions', 'Deeply Caring & Committed', 'Patient & Calm'].map((chip) => (
                      <span
                        key={chip}
                        className="helper-chip"
                        onClick={() =>
                          setIntentionsAndFeelings((prev) => (prev ? `${prev} ${chip}.` : `${chip}.`))
                        }
                      >
                        + {chip}
                      </span>
                    ))}
                  </div>
                </div>
                <textarea
                  className="input"
                  rows={3}
                  placeholder="Honest feelings, sincerity, long-term commitment, emotional maturity, serious life goals..."
                  value={intentionsAndFeelings}
                  onChange={(e) => setIntentionsAndFeelings(e.target.value)}
                  style={{ width: '100%', fontSize: '0.86rem' }}
                />
              </div>

              {/* Requirement 3: Career Background & Current Situation */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: '0.84rem', fontWeight: 600, color: '#cbd5e1' }}>
                    2. Career Background, Industry & Current Situation (Requirement 3):
                  </label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {['Software Engineering Career', 'Financial Stability', 'Hardworking & Focused'].map((chip) => (
                      <span
                        key={chip}
                        className="helper-chip"
                        onClick={() =>
                          setCareerSituation((prev) => (prev ? `${prev} ${chip}.` : `${chip}.`))
                        }
                      >
                        + {chip}
                      </span>
                    ))}
                  </div>
                </div>
                <textarea
                  className="input"
                  rows={3}
                  placeholder="Software engineer / tech professional, company/work domain, career growth, financial security, dedication..."
                  value={careerSituation}
                  onChange={(e) => setCareerSituation(e.target.value)}
                  style={{ width: '100%', fontSize: '0.86rem' }}
                />
              </div>

              {/* Requirement 3: Education Background */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: '0.84rem', fontWeight: 600, color: '#cbd5e1' }}>
                    3. Education & Academic Background (Requirement 3):
                  </label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {['B.Tech in Computer Science', 'Engineering Graduate', 'Analytical Excellence'].map((chip) => (
                      <span
                        key={chip}
                        className="helper-chip"
                        onClick={() =>
                          setEducationBackground((prev) => (prev ? `${prev} ${chip}.` : `${chip}.`))
                        }
                      >
                        + {chip}
                      </span>
                    ))}
                  </div>
                </div>
                <textarea
                  className="input"
                  rows={2}
                  placeholder="Degrees, engineering, computer science, technical qualifications, university..."
                  value={educationBackground}
                  onChange={(e) => setEducationBackground(e.target.value)}
                  style={{ width: '100%', fontSize: '0.86rem' }}
                />
              </div>

              {/* Requirement 2: Personal Background & Family Values */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: '0.84rem', fontWeight: 600, color: '#cbd5e1' }}>
                    4. Personal Background & Family Values (Requirement 2):
                  </label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {['Respectable Family Values', 'High Moral Integrity', 'Loyalty & Truthfulness'].map((chip) => (
                      <span
                        key={chip}
                        className="helper-chip"
                        onClick={() =>
                          setPersonalBackground((prev) => (prev ? `${prev} ${chip}.` : `${chip}.`))
                        }
                      >
                        + {chip}
                      </span>
                    ))}
                  </div>
                </div>
                <textarea
                  className="input"
                  rows={2}
                  placeholder="Cultural values, family honor, respectful upbringing, integrity, and ethical conduct..."
                  value={personalBackground}
                  onChange={(e) => setPersonalBackground(e.target.value)}
                  style={{ width: '100%', fontSize: '0.86rem' }}
                />
              </div>

              {/* Requirement 4: Communication Reason with Family */}
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, color: '#cbd5e1', marginBottom: 6 }}>
                  5. Why Wasim Wants to Communicate with Muskan's Family / Brother (Requirement 4):
                </label>
                <textarea
                  className="input"
                  rows={2}
                  placeholder="To establish a respectful bridge of communication, clarify sincere intentions, honor family boundaries, and build mutual trust..."
                  value={communicationReason}
                  onChange={(e) => setCommunicationReason(e.target.value)}
                  style={{ width: '100%', fontSize: '0.86rem' }}
                />
              </div>
            </div>
          )}

          {/* TAB 4: CONTEXT, KNOWLEDGE BASE & MEMORY */}
          {activeTab === 'CONTEXT' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* Shared History & Context */}
              <div className="card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Clock size={18} color="#a855f7" />
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc' }}>
                    Shared Relationship Context & History
                  </h3>
                </div>
                <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: '#94a3b8' }}>
                  Give the AI background context about how you know {selectedContact.name || selectedContact.phoneNumber} and what you've discussed before.
                </p>

                <textarea
                  className="input"
                  rows={3}
                  placeholder="E.g., How you know each other, previous topics discussed, inside memories, current standing in the relationship..."
                  value={conversationContext}
                  onChange={(e) => setConversationContext(e.target.value)}
                  style={{ width: '100%', fontSize: '0.86rem' }}
                />
              </div>

              {/* Knowledge Base & Custom Directives (Requirements 5, 8, 9) */}
              <div className="card">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, color: '#cbd5e1', marginBottom: 6 }}>
                      Contact Knowledge Base (Facts & Ground Truths - Req 5):
                    </label>
                    <textarea
                      className="input"
                      rows={5}
                      placeholder="Specific facts, family member names, agreed dates, likes/dislikes, inside references..."
                      value={knowledgeBase}
                      onChange={(e) => setKnowledgeBase(e.target.value)}
                      style={{ width: '100%', fontSize: '0.86rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, color: '#cbd5e1', marginBottom: 6 }}>
                      Custom AI Directives & Guardrails:
                    </label>
                    <textarea
                      className="input"
                      rows={5}
                      placeholder="Special instructions for Gemini (e.g., 'Keep replies under 2 sentences', 'Never bring up past disagreements', 'Always be respectful')..."
                      value={customInstructions}
                      onChange={(e) => setCustomInstructions(e.target.value)}
                      style={{ width: '100%', fontSize: '0.85rem' }}
                    />
                  </div>
                </div>
              </div>

              {/* Conversation Memory Switch (Requirement 7) */}
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Database size={20} color="#25D366" />
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#f8fafc' }}>
                        Isolated Conversation Memory (Requirement 7)
                      </h4>
                      <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
                        Maintains isolated multi-turn context memory exclusively for this contact so conversations flow naturally across previous turns.
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        cursor: 'pointer',
                        fontSize: '0.86rem',
                        fontWeight: 600,
                        color: memoryEnabled ? '#25D366' : '#94a3b8',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={memoryEnabled}
                        onChange={(e) => setMemoryEnabled(e.target.checked)}
                        style={{ width: 16, height: 16, accentColor: '#25D366', cursor: 'pointer' }}
                      />
                      {memoryEnabled ? 'Memory Enabled' : 'Memory Disabled'}
                    </label>

                    <button
                      type="button"
                      className="chip-btn"
                      onClick={handleResetMemory}
                      style={{ fontSize: '0.76rem', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                    >
                      <RefreshCw size={12} style={{ marginRight: 4 }} />
                      Clear Memory
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 6. BOTTOM FLOATING ACTION DOCK */}
          <div className="glass-floating-dock">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  display: 'inline-block',
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  background: enabled ? '#25D366' : '#94a3b8',
                  boxShadow: enabled ? '0 0 12px #25D366' : 'none',
                }}
              />
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#f8fafc' }}>
                  {enabled ? 'Personal AI is ACTIVE' : 'Personal AI is OFF'}
                </div>
                <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                  Target: {selectedContact.name || selectedContact.phoneNumber} ({relationship}) • {identityMode === 'WASIM_ASSISTANT' ? 'AI Assistant' : 'Direct Wasim'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                className="chip-btn"
                onClick={() => handleSaveSettings(enabled)}
                disabled={saving}
                style={{ padding: '9px 18px', fontSize: '0.85rem' }}
              >
                <Save size={14} style={{ marginRight: 6 }} />
                {saving ? 'Saving...' : 'Save Configuration'}
              </button>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleSaveSettings(true)}
                disabled={saving}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 24px',
                  fontSize: '0.92rem',
                  fontWeight: 700,
                  background: 'linear-gradient(135deg, #25D366 0%, #10b981 100%)',
                  boxShadow: '0 4px 18px rgba(37, 211, 102, 0.4)',
                }}
              >
                <Sparkles size={16} />
                {saving ? 'Activating...' : 'Activate Personal AI'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUICK ADD VIP CONTACT MODAL */}
      {isAddVipModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.8)',
            backdropFilter: 'blur(6px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setIsAddVipModalOpen(false)}
        >
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: 480,
              background: '#0f172a',
              borderColor: 'rgba(255, 255, 255, 0.15)',
              padding: 24,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ShieldCheck size={22} color="#25D366" />
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: '#f8fafc' }}>
                  Add Contact to VIP Whitelist
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddVipModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <p style={{ margin: '0 0 16px', fontSize: '0.84rem', color: '#94a3b8' }}>
              Only contacts registered in your VIP Whitelist can have Personal AI activated.
            </p>

            <form onSubmit={handleCreateVipContact} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1', marginBottom: 6 }}>
                  WhatsApp Phone Number *
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="+919876543210"
                  value={newVipPhone}
                  onChange={(e) => setNewVipPhone(e.target.value)}
                  required
                  style={{ width: '100%', fontSize: '0.88rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1', marginBottom: 6 }}>
                  Contact Name / Nickname
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="E.g., Muskan"
                  value={newVipName}
                  onChange={(e) => setNewVipName(e.target.value)}
                  style={{ width: '100%', fontSize: '0.88rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, color: '#cbd5e1', marginBottom: 6 }}>
                  Relationship
                </label>
                <select
                  className="input"
                  value={newVipRel}
                  onChange={(e) => setNewVipRel(e.target.value)}
                  style={{ width: '100%', fontSize: '0.88rem' }}
                >
                  {COMMON_RELATIONSHIPS.map((rel) => (
                    <option key={rel} value={rel}>
                      {rel}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => setIsAddVipModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={addingVip}
                >
                  {addingVip ? 'Adding...' : 'Add to VIP & Continue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LIVE MONITORING MODAL */}
      {isMonitorModalOpen && selectedContact && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.8)',
            backdropFilter: 'blur(6px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setIsMonitorModalOpen(false)}
        >
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: 720,
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
              background: '#0f172a',
              borderColor: 'rgba(255, 255, 255, 0.15)',
              overflow: 'hidden',
              padding: 0,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#f8fafc' }}>
                  Live Conversation Monitor
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
                  {selectedContact.name || selectedContact.phoneNumber} ({relationship})
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={handleToggleTakeover}
                  disabled={takeoverLoading}
                  style={{
                    background: manualTakeover ? 'rgba(245, 158, 11, 0.25)' : 'rgba(56, 189, 248, 0.15)',
                    color: manualTakeover ? '#f59e0b' : '#38bdf8',
                  }}
                >
                  {manualTakeover ? 'Human Takeover Active' : 'Take Over Chat'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsMonitorModalOpen(false)}
                  style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Modal Message Feed */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {loadingMonitor ? (
                <div style={{ textAlign: 'center', padding: '30px 0', color: '#94a3b8', fontSize: '0.88rem' }}>
                  Loading recent messages...
                </div>
              ) : monitorLogs.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px 0', color: '#94a3b8', fontSize: '0.88rem' }}>
                  No recent messages logged for this contact yet.
                </div>
              ) : (
                monitorLogs.map((log) => (
                  <div
                    key={log._id}
                    style={{
                      padding: '12px 16px',
                      borderRadius: 12,
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid rgba(255, 255, 255, 0.06)',
                      fontSize: '0.86rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: '0.74rem', color: '#64748b' }}>
                      <span>{log.sender}</span>
                      <span>{new Date(log.createdAt).toLocaleTimeString()}</span>
                    </div>

                    <div style={{ color: '#e2e8f0', marginBottom: 6 }}>
                      <strong style={{ color: '#38bdf8' }}>In: </strong>
                      {log.messageIn || '—'}
                    </div>

                    {log.messageOut && (
                      <div style={{ color: '#86efac' }}>
                        <strong style={{ color: '#25D366' }}>Out: </strong>
                        {log.messageOut}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: '14px 20px',
                borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: 'rgba(255, 255, 255, 0.02)',
              }}
            >
              <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                Status: {manualTakeover ? 'Paused for Human Takeover' : enabled ? 'AI Active' : 'Personal AI Off'}
              </span>
              <button
                type="button"
                className="chip-btn"
                onClick={handleOpenMonitor}
                style={{ fontSize: '0.78rem' }}
              >
                <RefreshCw size={13} style={{ marginRight: 6 }} />
                Refresh Feed
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
