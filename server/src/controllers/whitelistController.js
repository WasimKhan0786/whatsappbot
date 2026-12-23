const WhitelistContact = require('../models/WhitelistContact');
const BotSettings = require('../models/BotSettings');
const { analyzeChatSample } = require('../services/personaService');
const { normalizeToE164 } = require('../utils/phoneUtils');

const CORE_TONES = ['LOVE', 'RESPECTFUL', 'ANGRY', 'CASUAL'];

function cleanPhone(phone) {
  return normalizeToE164(phone);
}

// Sync BotSettings.allowedPhoneNumber with WhitelistContact collection
async function syncBotSettings() {
  try {
    const contacts = await WhitelistContact.find();
    const phoneList = contacts.map((c) => c.phoneNumber).join(',');
    await BotSettings.findOneAndUpdate(
      { key: 'global_settings' },
      { allowedPhoneNumber: phoneList },
      { upsert: true }
    );
  } catch (err) {
    console.error('[WhitelistController] Failed to sync BotSettings:', err.message);
  }
}

// GET /api/whitelist
async function getContacts(req, res) {
  try {
    const contacts = await WhitelistContact.find().sort({ createdAt: -1 });
    res.json({
      success: true,
      data: contacts,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

// POST /api/whitelist
async function addContact(req, res) {
  try {
    const { phoneNumber, relationship, name, notes, persona, customToneInstructions } = req.body;

    if (!phoneNumber || phoneNumber.trim() === '') {
      return res.status(400).json({ success: false, error: 'Phone number is required.' });
    }

    const formattedPhone = cleanPhone(phoneNumber);
    if (!formattedPhone || formattedPhone.length < 8) {
      return res.status(400).json({ success: false, error: 'Invalid phone number format.' });
    }

    const cleanRelationship = (relationship || 'Friend').trim();
    const cleanName = (name || '').trim();
    const cleanNotes = (notes || '').trim();
    const cleanPersona = (persona || 'AUTO').trim();
    const cleanCustomTone = (customToneInstructions || '').trim();
    const cleanChatSample = (req.body.rawChatSample || '').trim();
    const messageLimit = typeof req.body.maxMessageLimit === 'number' ? Math.max(0, req.body.maxMessageLimit) : (parseInt(req.body.maxMessageLimit, 10) || 0);
    const closingMsg = (req.body.customClosingMessage || '').trim();

    let styleProfile = undefined;
    if (cleanChatSample && cleanChatSample.length >= 20) {
      try {
        const displayName = cleanName || cleanRelationship;
        styleProfile = await analyzeChatSample(cleanChatSample, displayName, cleanRelationship);
      } catch (styleErr) {
        console.warn('[WhitelistController] Chat analysis warning on add:', styleErr.message);
      }
    }

    const updateDoc = {
      phoneNumber: formattedPhone,
      relationship: cleanRelationship,
      name: cleanName,
      notes: cleanNotes,
      persona: cleanPersona,
      customToneInstructions: cleanCustomTone,
      maxMessageLimit: messageLimit,
      customClosingMessage: closingMsg,
    };

    if (typeof req.body.autoReplyEnabled === 'boolean') {
      updateDoc.autoReplyEnabled = req.body.autoReplyEnabled;
    }

    if (typeof req.body.useNameInReplies === 'boolean') {
      updateDoc.useNameInReplies = req.body.useNameInReplies;
    }

    if (['AUTO', 'MALE', 'FEMALE'].includes(String(req.body.gender || '').toUpperCase())) {
      updateDoc.gender = String(req.body.gender).toUpperCase();
    }

    if (CORE_TONES.includes(cleanPersona)) {
      updateDoc['personalAi.personality'] = cleanPersona;
    }

    if (styleProfile) {
      updateDoc.rawChatSample = cleanChatSample;
      updateDoc.styleProfile = styleProfile;
    }

    // Upsert contact with dynamic persona and optional style profile
    const contact = await WhitelistContact.findOneAndUpdate(
      { phoneNumber: formattedPhone },
      updateDoc,
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // Sync to BotSettings
    await syncBotSettings();

    res.status(201).json({
      success: true,
      message: `Contact ${formattedPhone} (${cleanRelationship}) added to whitelist.`,
      data: contact,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

// POST /api/whitelist/:id/analyze-chat
async function analyzeAndSaveChatStyle(req, res) {
  try {
    const { id } = req.params;
    const { chatText } = req.body;

    if (!chatText || chatText.trim().length < 20) {
      return res.status(400).json({
        success: false,
        error: 'Chat sample text must contain at least 20 characters of conversational exchanges.',
      });
    }

    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'Contact not found.' });
    }

    const displayName = contact.name || contact.relationship;
    const profile = await analyzeChatSample(chatText, displayName, contact.relationship);

    contact.rawChatSample = chatText;
    contact.styleProfile = profile;
    await contact.save();

    res.json({
      success: true,
      message: `Chat style successfully analyzed and learned for ${displayName}!`,
      data: contact,
    });
  } catch (error) {
    console.error('[WhitelistController] analyzeAndSaveChatStyle error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

// DELETE /api/whitelist/:id/chat-style
async function clearChatStyle(req, res) {
  try {
    const { id } = req.params;
    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'Contact not found.' });
    }

    contact.rawChatSample = '';
    contact.styleProfile = {
      hasCustomStyle: false,
      analyzedAt: null,
      tone: '',
      vocabulary: [],
      typingHabits: '',
      typicalPhrases: [],
      sampleSnippets: [],
      stylePromptDirective: '',
    };
    await contact.save();

    res.json({
      success: true,
      message: `Custom chat style cleared for ${contact.phoneNumber}. Reverted to standard dynamic persona.`,
      data: contact,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

// DELETE /api/whitelist/:id
async function deleteContact(req, res) {
  try {
    const { id } = req.params;
    const deleted = await WhitelistContact.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Contact not found.' });
    }

    // Sync to BotSettings
    await syncBotSettings();

    res.json({
      success: true,
      message: `Contact ${deleted.phoneNumber} removed from whitelist.`,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

// PUT /api/whitelist/:id/crm-tag
async function updateCrmTag(req, res) {
  try {
    const { id } = req.params;
    const { crmTag, sentimentScore, intentSummary } = req.body;

    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'Contact not found.' });
    }

    if (crmTag) {
      contact.crmTag = crmTag.toUpperCase();
    }
    if (sentimentScore) {
      contact.sentimentScore = sentimentScore.toUpperCase();
    }
    if (typeof intentSummary === 'string') {
      contact.intentSummary = intentSummary.trim();
    }
    contact.crmUpdatedAt = new Date();
    await contact.save();

    res.json({
      success: true,
      message: `CRM tag updated to [${contact.crmTag}] for ${contact.name || contact.phoneNumber}`,
      data: contact,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

// POST /api/whitelist/:id/reset-counter
async function resetMessageCounter(req, res) {
  try {
    const { id } = req.params;
    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'Contact not found.' });
    }

    contact.messagesSentCount = 0;
    contact.isCapReached = false;
    contact.isFarewellSent = false;
    contact.capReachedAt = null;
    await contact.save();

    // Also reset matching ChatSession in MongoDB
    try {
      const ChatSession = require('../models/ChatSession');
      const cleanDigits = contact.phoneNumber.replace(/\D/g, '');
      if (cleanDigits) {
        await ChatSession.updateMany(
          { sessionId: { $regex: cleanDigits } },
          { $set: { messagesSentCount: 0, isCapReached: false, isFarewellSent: false, capReachedAt: null } }
        );
      }
    } catch (sessionErr) {
      console.warn('[WhitelistController] Session counter reset note:', sessionErr.message);
    }

    res.json({
      success: true,
      message: `Message counter reset to 0 for ${contact.name || contact.phoneNumber}. Bot replies are unblocked!`,
      data: contact,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

// PUT /api/whitelist/:id/message-limit
async function setContactMessageLimit(req, res) {
  try {
    const { id } = req.params;
    const { maxMessageLimit, customClosingMessage } = req.body;

    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'Contact not found.' });
    }

    if (maxMessageLimit !== undefined) {
      const parsedLimit = typeof maxMessageLimit === 'number' ? Math.max(0, maxMessageLimit) : (parseInt(maxMessageLimit, 10) || 0);
      contact.maxMessageLimit = parsedLimit;
      // If limit increased above current sent count or set to unlimited (0), unblock cap
      if (parsedLimit === 0 || parsedLimit > contact.messagesSentCount) {
        contact.isCapReached = false;
        contact.isFarewellSent = false;
        contact.capReachedAt = null;
      } else if (contact.messagesSentCount >= parsedLimit && parsedLimit > 0) {
        contact.isCapReached = true;
      }
    }

    if (customClosingMessage !== undefined) {
      contact.customClosingMessage = customClosingMessage.trim();
    }

    await contact.save();

    res.json({
      success: true,
      message: `Message limit updated for ${contact.name || contact.phoneNumber} (${contact.maxMessageLimit === 0 ? 'Unlimited' : contact.maxMessageLimit + ' msgs'}).`,
      data: contact,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

// PUT /api/whitelist/:id/personal-ai
// Updates dedicated Personal Conversation AI settings for this VIP contact
async function updatePersonalAiSettings(req, res) {
  try {
    const { id } = req.params;
    const {
      enabled,
      identityMode,
      memoryEnabled,
      personality,
      customPersonality,
      conversationContext,
      muskanFamilyMode,
      wasimContext,
      customInstructions,
      knowledgeBase,
    } = req.body;

    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'VIP Contact not found.' });
    }

    if (!contact.personalAi) {
      contact.personalAi = {};
    }

    if (enabled !== undefined) {
      contact.personalAi.enabled = Boolean(enabled);
    }
    if (identityMode !== undefined) {
      contact.personalAi.identityMode = identityMode;
    }
    if (memoryEnabled !== undefined) {
      contact.personalAi.memoryEnabled = Boolean(memoryEnabled);
    }
    if (personality !== undefined) {
      contact.personalAi.personality = personality;
      if (CORE_TONES.includes(personality)) {
        contact.persona = personality;
      }
    }
    if (customPersonality !== undefined) {
      contact.personalAi.customPersonality = String(customPersonality).trim();
    }
    if (conversationContext !== undefined) {
      contact.personalAi.conversationContext = String(conversationContext).trim();
    }

    // Muskan & Family Mode (Requirements 1, 4, 8)
    if (muskanFamilyMode) {
      contact.personalAi.muskanFamilyMode = {
        enabled: Boolean(muskanFamilyMode.enabled),
        whoIsMuskan: String(muskanFamilyMode.whoIsMuskan || '').trim(),
        relationshipHistory: String(muskanFamilyMode.relationshipHistory || '').trim(),
        familyRole: muskanFamilyMode.familyRole || 'MUSKAN',
        brotherCommunicationReason: String(muskanFamilyMode.brotherCommunicationReason || '').trim(),
        contextNotes: String(muskanFamilyMode.contextNotes || '').trim(),
      };
    }

    // Wasim Context (Requirements 2, 3, 4)
    if (wasimContext) {
      contact.personalAi.wasimContext = {
        careerSituation: String(wasimContext.careerSituation || '').trim(),
        educationBackground: String(wasimContext.educationBackground || '').trim(),
        intentionsAndFeelings: String(wasimContext.intentionsAndFeelings || '').trim(),
        personalBackground: String(wasimContext.personalBackground || '').trim(),
        communicationReason: String(wasimContext.communicationReason || '').trim(),
      };
    }

    if (customInstructions !== undefined) {
      contact.personalAi.customInstructions = String(customInstructions).trim();
    }
    if (knowledgeBase !== undefined) {
      contact.personalAi.knowledgeBase = String(knowledgeBase).trim();
    }

    contact.personalAi.updatedAt = new Date();
    await contact.save();

    res.json({
      success: true,
      message: `Personal Conversation AI settings updated for ${contact.name || contact.phoneNumber}.`,
      data: contact,
    });
  } catch (error) {
    console.error('[WhitelistController] updatePersonalAiSettings error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

// POST /api/whitelist/:id/personal-ai/takeover
// Toggles manual human takeover for a VIP contact, pausing or resuming AI
async function togglePersonalAiTakeover(req, res) {
  try {
    const { id } = req.params;
    const { takeover, reason } = req.body;

    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'VIP Contact not found.' });
    }

    if (!contact.personalAi) {
      contact.personalAi = {};
    }

    const nextTakeover = takeover !== undefined ? Boolean(takeover) : !contact.personalAi.manualTakeover;
    contact.personalAi.manualTakeover = nextTakeover;
    contact.personalAi.takeoverReason = nextTakeover ? (reason || 'Manual human takeover by Wasim via dashboard') : '';
    contact.personalAi.takeoverAt = nextTakeover ? new Date() : null;
    await contact.save();

    // Sync with ChatSession live agent handover engine
    try {
      const { activateHandover, resumeSession } = require('../services/chatHistoryService');
      const cleanPhone = contact.phoneNumber.replace(/\D/g, '');
      if (nextTakeover) {
        await activateHandover(contact.phoneNumber, 'KEYWORD_HUMAN');
        if (cleanPhone) await activateHandover(cleanPhone, 'KEYWORD_HUMAN');
      } else {
        await resumeSession(contact.phoneNumber);
        if (cleanPhone) await resumeSession(cleanPhone);
      }
    } catch (syncErr) {
      console.warn('[WhitelistController] Handover sync note:', syncErr.message);
    }

    res.json({
      success: true,
      manualTakeover: nextTakeover,
      message: nextTakeover
        ? `Manual takeover ACTIVATED for ${contact.name || contact.phoneNumber}. AI is paused so you can chat directly.`
        : `Manual takeover DEACTIVATED for ${contact.name || contact.phoneNumber}. AI replies have resumed.`,
      data: contact,
    });
  } catch (error) {
    console.error('[WhitelistController] togglePersonalAiTakeover error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

// GET /api/whitelist/:id/personal-ai/messages
// Retrieves recent message logs and conversation turns for live monitoring
async function getPersonalAiContactMessages(req, res) {
  try {
    const { id } = req.params;
    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'VIP Contact not found.' });
    }

    const MessageLog = require('../models/MessageLog');
    const ChatSession = require('../models/ChatSession');
    const cleanDigits = contact.phoneNumber.replace(/\D/g, '');

    // 1. Fetch recent message logs
    const logs = await MessageLog.find({
      $or: [
        { sender: contact.phoneNumber },
        { sender: cleanDigits },
        { sender: { $regex: cleanDigits, $options: 'i' } },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(40);

    // 2. Fetch session multi-turn context
    let session = await ChatSession.findOne({ sessionId: contact.phoneNumber });
    if (!session && cleanDigits) {
      session = await ChatSession.findOne({ sessionId: { $regex: cleanDigits } });
    }

    res.json({
      success: true,
      contact: {
        _id: contact._id,
        name: contact.name,
        phoneNumber: contact.phoneNumber,
        relationship: contact.relationship,
        personalAi: contact.personalAi,
      },
      logs: logs.reverse(),
      sessionMessages: session ? session.messages : [],
      isHandedOff: Boolean(session?.isHandedOff || contact.personalAi?.manualTakeover),
    });
  } catch (error) {
    console.error('[WhitelistController] getPersonalAiContactMessages error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

// DELETE /api/whitelist/:id/personal-ai/memory
// Resets conversation memory for this contact while keeping their configuration intact
async function clearPersonalAiContactMemory(req, res) {
  try {
    const { id } = req.params;
    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'VIP Contact not found.' });
    }

    const ChatSession = require('../models/ChatSession');
    const cleanDigits = contact.phoneNumber.replace(/\D/g, '');

    await ChatSession.deleteMany({
      $or: [
        { sessionId: contact.phoneNumber },
        { sessionId: cleanDigits },
        { sessionId: { $regex: cleanDigits } },
      ],
    });

    res.json({
      success: true,
      message: `Conversation memory cleared for ${contact.name || contact.phoneNumber}. Next message will start with a fresh context.`,
    });
  } catch (error) {
    console.error('[WhitelistController] clearPersonalAiContactMemory error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

// PATCH /api/whitelist/:id/auto-reply
async function toggleContactAutoReply(req, res) {
  try {
    const { id } = req.params;
    const { autoReplyEnabled } = req.body;

    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'Contact not found.' });
    }

    const nextValue = typeof autoReplyEnabled === 'boolean' ? autoReplyEnabled : !(contact.autoReplyEnabled !== false);
    contact.autoReplyEnabled = nextValue;
    await contact.save();

    res.json({
      success: true,
      autoReplyEnabled: nextValue,
      message: `Auto-reply ${nextValue ? 'ENABLED' : 'PAUSED'} for ${contact.name || contact.phoneNumber}.`,
      data: contact,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

// PATCH /api/whitelist/:id/persona
async function updateContactPersona(req, res) {
  try {
    const { id } = req.params;
    const { persona } = req.body;

    const allowed = ['AUTO', 'LOVE', 'RESPECTFUL', 'ANGRY', 'CASUAL', 'CASUAL_SLANG', 'ROMANTIC', 'FRIENDLY', 'EMOTIONAL', 'PROFESSIONAL', 'CUSTOM'];
    const cleanPersona = String(persona || 'AUTO').toUpperCase().trim();
    if (!allowed.includes(cleanPersona)) {
      return res.status(400).json({ success: false, error: `Invalid persona tone: ${cleanPersona}` });
    }

    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'Contact not found.' });
    }

    contact.persona = cleanPersona;
    if (CORE_TONES.includes(cleanPersona)) {
      if (!contact.personalAi) contact.personalAi = {};
      contact.personalAi.personality = cleanPersona;
      contact.personalAi.updatedAt = new Date();
    }
    await contact.save();

    res.json({
      success: true,
      persona: cleanPersona,
      message: `Persona updated to [${cleanPersona}] for ${contact.name || contact.phoneNumber}.`,
      data: contact,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

// PATCH /api/whitelist/:id/name-mode
async function toggleContactNameMode(req, res) {
  try {
    const { id } = req.params;
    const { useNameInReplies } = req.body;

    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'Contact not found.' });
    }

    const nextValue = typeof useNameInReplies === 'boolean' ? useNameInReplies : !(contact.useNameInReplies !== false);
    contact.useNameInReplies = nextValue;
    await contact.save();

    res.json({
      success: true,
      useNameInReplies: nextValue,
      message: `Name addressing ${nextValue ? 'ENABLED' : 'OFF'} for ${contact.name || contact.phoneNumber}.`,
      data: contact,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

// PATCH /api/whitelist/:id/gender
async function updateContactGender(req, res) {
  try {
    const { id } = req.params;
    const nextGender = String(req.body.gender || 'AUTO').toUpperCase().trim();
    if (!['AUTO', 'MALE', 'FEMALE'].includes(nextGender)) {
      return res.status(400).json({ success: false, error: 'Gender must be AUTO, MALE, or FEMALE.' });
    }

    const contact = await WhitelistContact.findById(id);
    if (!contact) {
      return res.status(404).json({ success: false, error: 'Contact not found.' });
    }

    contact.gender = nextGender;
    await contact.save();

    res.json({
      success: true,
      gender: nextGender,
      message: `Gender set to [${nextGender}] for ${contact.name || contact.phoneNumber}.`,
      data: contact,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

module.exports = {
  getContacts,
  addContact,
  deleteContact,
  analyzeAndSaveChatStyle,
  clearChatStyle,
  updateCrmTag,
  resetMessageCounter,
  setContactMessageLimit,
  syncBotSettings,
  updatePersonalAiSettings,
  togglePersonalAiTakeover,
  getPersonalAiContactMessages,
  clearPersonalAiContactMemory,
  toggleContactAutoReply,
  updateContactPersona,
  toggleContactNameMode,
  updateContactGender,
};

