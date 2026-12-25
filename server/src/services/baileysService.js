const {
  default: makeWASocket,
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  downloadMediaMessage,
} = require('@whiskeysockets/baileys');
const QRCode = require('qrcode');
const pino = require('pino');
const path = require('path');
const fs = require('fs');
const { generateGeminiReply } = require('./geminiService');
const { processIncomingMedia } = require('./mediaService');
const { checkActiveSchedule, startOutboundScheduler } = require('./scheduleService');
const { buildDynamicPersonaPrompt, resolveContactPersona, stripKinshipTerms } = require('./personaService');
const { normalizeToE164, findMatchingWhitelistContact } = require('../utils/phoneUtils');
const {
  nextSequenceToken,
  evaluateHolidayOverride,
  evaluateOperatingSchedule,
  resolveResponseDelayPlan,
  executeTypingPresencePlan,
} = require('./automationTimingService');
const {
  getGeminiChatHistory,
  recordMessageExchange,
  detectAgentKeyword,
  isSessionHandedOff,
  activateHandover,
  recordFailedAttempt,
  resetFailedAttempts,
  getSessionMessageCount,
  incrementSessionMessageCount,
  getContactMessageCountInfo,
  incrementContactMessageCount,
  markContactFarewellSent,
  resolveFarewellClosingMessage,
} = require('./chatHistoryService');
const { processGameTurn } = require('./gameService');
const { analyzeAndTagContact } = require('./crmService');
const BotSettings = require('../models/BotSettings');
const MessageLog = require('../models/MessageLog');
const WhitelistContact = require('../models/WhitelistContact');
const {
  detectLocationQuery,
  getCurrentLocation,
  updateLocationCoordinates,
  buildLocationTextMessage,
} = require('./locationService');
const { classifyMessage } = require('./messageRoutingService');
const { detectProfanity, handleProfanityStrike } = require('./profanityService');
const { extractImagePrompt, generateHuggingFaceImage } = require('./huggingFaceService');
const { generateImageWithFallback } = require('./pollinationsService');
const { recordOwnerActivity, checkOwnerInactivityStatus } = require('./inactivityTimerService');
const {
  extractNewsQuery,
  fetchRealTimeNews,
  formatNewsForWhatsApp,
} = require('./worldNewsService');
const {
  storeConversationVector,
  queryRelevantHistory,
  formatSemanticContextForPrompt,
} = require('./pineconeService');
const { routeAndGenerateAiReply } = require('./aiRouterService');
const { uploadMediaToR2 } = require('./r2StorageService');
const {
  extractSearchQuery,
  searchGoogle,
  formatSearchResultsForWhatsApp,
} = require('./googleSearchService');
const {
  fetchNasaApod,
  fetchNearEarthObjects,
  extractNasaRequest,
  formatNasaApodForWhatsApp,
  formatNasaNeoForWhatsApp,
} = require('./nasaService');
const {
  fetchCurrentWeather,
  extractWeatherQuery,
  formatWeatherForWhatsApp,
} = require('./weatherService');
const {
  transcribeAudioWithDeepgram,
  synthesizeVoiceNote,
  shouldReplyWithVoice,
} = require('./speechService');
const {
  searchWebLive,
  extractLiveSearchQuery,
  formatSearchSummaryForWhatsApp,
} = require('./webSearchService');
const {
  searchSpotifyTracks,
  extractSongQuery,
  formatSpotifyCardForWhatsApp,
} = require('./spotifyService');
const {
  extractUrlsFromText,
  isSafetyCheckRequested,
  scanUrlSafety,
  formatSafetyReportForWhatsApp,
} = require('./securityScanService');
const {
  extractFinanceQuery,
  fetchMarketRate,
  formatFinanceReportForWhatsApp,
} = require('./financeService');
const {
  extractRecipeQuery,
  fetchRecipe,
  formatRecipeForWhatsApp,
} = require('./recipeService');
const {
  isBackgroundRemovalRequested,
  removeImageBackground,
} = require('./backgroundRemovalService');

// State variables
let sock = null;
let currentQrCode = null;
let connectionStatus = 'disconnected'; // 'disconnected' | 'qr_ready' | 'connecting' | 'connected'
let connectedPhoneNumber = null;
let isInitializing = false;
const groupCooldownMap = new Map();

const authPath = path.resolve(__dirname, '../../auth_info_baileys');

async function resolveSenderPhoneNumber(senderJid, msg) {
  // 1. Check if remoteJidAlt / participantAlt / participant is provided on msg.key
  const altJid = msg?.key?.remoteJidAlt || msg?.key?.participantAlt || msg?.key?.participant;
  if (altJid && typeof altJid === 'string' && altJid.includes('@s.whatsapp.net')) {
    const digits = altJid.replace(/@.*$/, '').replace(/\D/g, '');
    if (digits.length >= 7) return '+' + digits;
  }

  // 2. If senderJid is standard phone JID (@s.whatsapp.net)
  if (senderJid && typeof senderJid === 'string' && senderJid.includes('@s.whatsapp.net')) {
    const digits = senderJid.replace(/@.*$/, '').replace(/\D/g, '');
    if (digits.length >= 7) return '+' + digits;
  }

  // 3. If senderJid is LID (@lid), query Baileys signalRepository LID mapping
  if (senderJid && typeof senderJid === 'string' && senderJid.includes('@lid')) {
    if (sock?.signalRepository?.lidMapping?.getPNForLID) {
      try {
        const resolvedPn = await sock.signalRepository.lidMapping.getPNForLID(senderJid);
        if (resolvedPn && typeof resolvedPn === 'string') {
          const digits = resolvedPn.replace(/@.*$/, '').replace(/\D/g, '');
          if (digits.length >= 7) return '+' + digits;
        }
      } catch (e) {
        // ignore
      }
    }

    // 4. Check disk auth cache for lid-mapping-<phone>.json
    try {
      const lidClean = senderJid.replace(/@.*$/, '').replace(/\D/g, '');
      if (fs.existsSync(authPath)) {
        const files = fs.readdirSync(authPath);
        for (const file of files) {
          if (file.startsWith('lid-mapping-') && file.endsWith('.json')) {
            const content = fs.readFileSync(path.join(authPath, file), 'utf8');
            if (content.includes(lidClean)) {
              const pn = file.replace('lid-mapping-', '').replace('.json', '');
              if (pn.length >= 7) {
                return '+' + pn;
              }
            }
          }
        }
      }
    } catch (fsErr) {
      // ignore
    }
  }

  // Fallback to raw digits
  const rawDigits = (senderJid || '').replace(/@.*$/, '').replace(/\D/g, '');
  return rawDigits ? '+' + rawDigits : senderJid;
}

function getMessageText(message) {
  if (!message) return '';
  return (
    message.conversation ||
    message.extendedTextMessage?.text ||
    message.imageMessage?.caption ||
    message.videoMessage?.caption ||
    message.documentMessage?.caption ||
    message.documentWithCaptionMessage?.message?.documentMessage?.caption ||
    ''
  );
}

function getMediaDetails(message) {
  if (!message) return null;
  const doc = message.documentMessage || message.documentWithCaptionMessage?.message?.documentMessage;
  const img = message.imageMessage || message.viewOnceMessage?.message?.imageMessage || message.viewOnceMessageV2?.message?.imageMessage;
  const aud = message.audioMessage;

  if (doc) {
    return {
      type: 'document',
      mimeType: doc.mimetype || 'application/pdf',
      fileName: doc.fileName || 'document.pdf',
      caption: doc.caption || '',
      rawMessage: doc,
    };
  }
  if (img) {
    return {
      type: 'image',
      mimeType: img.mimetype || 'image/jpeg',
      fileName: 'image.jpg',
      caption: img.caption || '',
      rawMessage: img,
    };
  }
  if (aud) {
    return {
      type: 'audio',
      mimeType: aud.mimetype || 'audio/ogg',
      fileName: aud.ptt ? 'voice_note.ogg' : 'audio.mp3',
      caption: '',
      isPtt: Boolean(aud.ptt),
      rawMessage: aud,
    };
  }
  return null;
}

/**
 * Simulates human typing behavior by updating presence on WhatsApp
 * @param {object} socketInstance - Baileys socket
 * @param {string} targetJid - JID to show typing to
 * @param {number} durationMs - Duration in milliseconds
 */
async function simulateTypingPresence(socketInstance, targetJid, durationMs = 2000) {
  if (!socketInstance || !targetJid) return;
  try {
    // 1. Send 'composing' presence to show "typing..." on recipient's WhatsApp
    await socketInstance.sendPresenceUpdate('composing', targetJid);

    // 2. Wait for the specified duration to mimic human typing rhythm
    await new Promise((resolve) => setTimeout(resolve, durationMs));

    // 3. Mark presence as 'paused' right before sending the message
    await socketInstance.sendPresenceUpdate('paused', targetJid);
  } catch (err) {
    // Non-fatal: presence failures should not block message sending
    console.warn(`[Baileys] Presence warning for ${targetJid}:`, err.message);
  }
}

async function initBaileys(forceRestart = false) {
  if (isInitializing && !forceRestart) {
    return;
  }
  isInitializing = true;
  connectionStatus = 'connecting';

  try {
    // Ensure auth folder exists
    if (!fs.existsSync(authPath)) {
      fs.mkdirSync(authPath, { recursive: true });
    }

    // Clean up previous socket if existing
    if (sock) {
      try {
        sock.ev.removeAllListeners();
        sock.end(undefined);
      } catch (err) {
        // ignore
      }
      sock = null;
    }

    const { state, saveCreds } = await useMultiFileAuthState(authPath);
    const { version, isLatest } = await fetchLatestBaileysVersion();
    console.log(`[Baileys] Initializing WhatsApp Web (v${version.join('.')}, isLatest: ${isLatest})`);

    sock = makeWASocket({
      version,
      auth: state,
      printQRInTerminal: true, // Also print to terminal for convenience
      logger: pino({ level: 'silent' }), // Suppress internal verbose pino logs
      browser: ['WhatsApp AI Bot', 'Chrome', '1.0.0'],
      syncFullHistory: false,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        try {
          currentQrCode = await QRCode.toDataURL(qr);
          connectionStatus = 'qr_ready';
          console.log('\n[Baileys] 📱 New WhatsApp Web QR code generated! Scan in browser or terminal.');
        } catch (qrErr) {
          console.error('[Baileys] Failed to generate QR data URL:', qrErr);
        }
      }

      if (connection === 'connecting') {
        connectionStatus = 'connecting';
      }

      if (connection === 'open') {
        connectionStatus = 'connected';
        currentQrCode = null; // Clear QR once connected
        const rawId = sock.user?.id || '';
        connectedPhoneNumber = '+' + rawId.replace(/:\d+@.*$/, '').replace(/@.*$/, '');
        console.log(`\n======================================================`);
        console.log(`✅ [Baileys] WhatsApp Web Connected Successfully!`);
        console.log(`📱 Connected as: ${connectedPhoneNumber}`);
        console.log(`======================================================\n`);

        // Start proactive scheduled broadcast runner
        startOutboundScheduler(() => sock);
      }

      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const isLoggedOut = statusCode === DisconnectReason.loggedOut;
        const isReplaced = statusCode === DisconnectReason.connectionReplaced || statusCode === 440;

        console.log(`[Baileys] Connection closed (status: ${statusCode}).`);

        if (isLoggedOut) {
          console.log('[Baileys] Device logged out. Clearing auth credentials.');
          connectionStatus = 'disconnected';
          connectedPhoneNumber = null;
          currentQrCode = null;
          try {
            if (fs.existsSync(authPath)) {
              fs.rmSync(authPath, { recursive: true, force: true });
            }
          } catch (cleanErr) {
            console.error('[Baileys] Error removing auth directory:', cleanErr.message);
          }
          setTimeout(() => initBaileys(true), 2000);
        } else if (isReplaced) {
          console.log('[Baileys] ⚠️ Connection replaced or duplicate socket detected. Cooling down before reconnecting...');
          connectionStatus = 'connecting';
          setTimeout(() => initBaileys(true), 6000);
        } else {
          // Standard network retry
          connectionStatus = 'connecting';
          setTimeout(() => initBaileys(true), 3000);
        }
      }
    });

    // Handle Incoming Messages
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;

      for (const msg of messages) {
        const senderJid = msg.key?.remoteJid;

        // 👑 Inactivity Timer: Detect when the owner sends a message
        if (msg.key?.fromMe) {
          if (
            senderJid &&
            !senderJid.endsWith('@g.us') &&
            !senderJid.endsWith('@broadcast') &&
            !senderJid.endsWith('@newsletter') &&
            senderJid !== 'status@broadcast'
          ) {
            try {
              const targetPhone = await resolveSenderPhoneNumber(senderJid, msg);
              await recordOwnerActivity(targetPhone);
              console.log(`[Baileys] 👑 Owner sent a message to ${targetPhone} -> Inactivity timer reset! Auto-replies paused.`);
            } catch (ownerActErr) {
              console.warn('[Baileys] Owner activity recording note:', ownerActErr.message);
            }
          }
          continue;
        }

        // Skip invalid messages, status broadcasts, newsletters/channels
        if (
          !msg.message ||
          !senderJid ||
          senderJid === 'status@broadcast' ||
          senderJid.endsWith('@broadcast') ||
          senderJid.endsWith('@newsletter')
        ) {
          continue;
        }

        // Resolve real phone number (even if WhatsApp uses LID addressing like @lid)
        const senderPhone = await resolveSenderPhoneNumber(senderJid, msg);
        const mediaDetails = getMediaDetails(msg.message);
        let messageText = getMessageText(msg.message);

        // Detect if incoming message is a WhatsApp Location Pin
        const locationMsg = msg.message?.locationMessage || msg.message?.liveLocationMessage;
        if (locationMsg && locationMsg.degreesLatitude && locationMsg.degreesLongitude) {
          messageText = `[Shared Location Pin: ${locationMsg.degreesLatitude.toFixed(4)}, ${locationMsg.degreesLongitude.toFixed(4)}]`;
        }

        // If media is present without typed caption, set descriptive placeholder
        if (mediaDetails && (!messageText || messageText.trim() === '')) {
          if (mediaDetails.type === 'document') {
            messageText = `[Sent Document: ${mediaDetails.fileName}]`;
          } else if (mediaDetails.type === 'audio') {
            messageText = mediaDetails.isPtt ? '[Sent Voice Note]' : '[Sent Audio Message]';
          } else {
            messageText = '[Sent Image]';
          }
        }

        if (!messageText || messageText.trim() === '') {
          continue;
        }

        console.log(`\n[Baileys] 📩 Incoming message from ${senderPhone} (JID: ${senderJid}): "${messageText}"`);

        // Check global bot settings from database
        try {
          const settings = await BotSettings.getSettings();

          if (!settings.isEnabled) {
            console.log(`[Baileys] Bot is currently disabled in settings. Skipping reply.`);
            continue;
          }

          const isGroup = Boolean(senderJid && senderJid.endsWith('@g.us'));

          // 👥 WHATSAPP GROUP AUTO-REPLY PIPELINE
          if (isGroup) {
            if (!settings.groupAutoReplyEnabled) {
              console.log(`[Baileys Group] 👥 Group message in ${senderJid} ignored: Group Auto-Reply is DISABLED.`);
              continue;
            }

            // 🎯 Target Groups Filter (Target Selected Groups Only)
            if (settings.groupTargetScope === 'SELECTED') {
              const targetList = Array.isArray(settings.targetGroups) ? settings.targetGroups : [];
              const isTargeted = targetList.some((tg) => {
                if (!tg || tg.isEnabled === false) return false;
                const cleanJid = (tg.jid || '').trim().toLowerCase();
                const cleanName = (tg.name || '').trim().toLowerCase();
                const incomingJid = senderJid.toLowerCase();
                return cleanJid === incomingJid || (cleanName && cleanName === incomingJid);
              });

              if (!isTargeted) {
                console.log(`[Baileys Group] 🔒 Message in ${senderJid} ignored (Group is NOT in your Selected Target Groups list).`);
                continue;
              }
            }

            // Anti-Spam / Cooldown check per group JID
            const lastGroupReply = groupCooldownMap.get(senderJid) || 0;
            const cooldownMs = (settings.groupCooldownSeconds || 5) * 1000;
            if (Date.now() - lastGroupReply < cooldownMs) {
              console.log(`[Baileys Group] ⏳ Cooldown active for group ${senderJid} (${Math.round((cooldownMs - (Date.now() - lastGroupReply)) / 1000)}s left). Skipping to prevent group flooding.`);
              continue;
            }

            const participantJid = msg.key?.participant || msg.participant || '';
            const participantPhone = participantJid ? participantJid.split('@')[0] : 'group_member';
            const senderName = msg.pushName || participantPhone;

            // Check Group Reply Mode (ALL vs MENTION_ONLY)
            if (settings.groupReplyMode === 'MENTION_ONLY') {
              const mentionedJids = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
              const botDigits = (connectedPhoneNumber || '').replace(/\D/g, '');
              const isMentioned = Boolean(botDigits && mentionedJids.some((j) => j.includes(botDigits)));
              const lowerText = messageText.toLowerCase();
              const triggers = (settings.groupTriggerKeywords || ['@bot', 'wasim', 'bot', 'bhai', 'help', 'kaha ho', 'suno'])
                .map((k) => k.toLowerCase().trim())
                .filter(Boolean);
              const hasTrigger = triggers.some((t) => lowerText.includes(t));
              const isQuotingBot = Boolean(
                botDigits &&
                msg.message?.extendedTextMessage?.contextInfo?.participant?.includes(botDigits)
              );

              if (!isMentioned && !hasTrigger && !isQuotingBot) {
                console.log(`[Baileys Group] ℹ️ Group message in ${senderJid} skipped (Mention/Keyword Mode active, no trigger matched).`);
                continue;
              }
            }

            console.log(`[Baileys Group] 🚀 Processing incoming group message in ${senderJid} from ${senderName}: "${messageText}"`);

            try {
              // Human Presence: Mark read and show composing status
              await sock.readMessages([msg.key]).catch(() => {});
              await sock.sendPresenceUpdate('composing', senderJid).catch(() => {});

              const groupPrompt = `${
                settings.groupSystemPrompt ||
                'Tum WhatsApp group ke ek sensible, helpful aur active member ho. Group conversation ko samajh kar bilkul relevant/related, short (1-2 sentences) aur natural jawab do. Desi Hinglish ya Hindi me reply karo jaise group me log baat karte hain. Kabhi faltu lambe robotic bhashan mat do aur na hi spam karo.'
              }\n\nGroup Context:\n- Group ID: ${senderJid}\n- Sender: ${senderName} (${participantPhone})\n- Incoming Group Message: "${messageText}"\n- Tone & Style: Group conversation se bilkul related, natural aur short (1-2 lines) reply do.`;

              const chatHistory = await getGeminiChatHistory(`group_${senderJid}`).catch(() => []);
              const aiResult = await routeAndGenerateAiReply({
                userMessage: `${senderName}: ${messageText}`,
                senderPhone: `group_${senderJid}`,
                dynamicPrompt: groupPrompt,
                chatHistory,
                mediaPayload: null,
              });

              let replyText = aiResult.replyText;

              // Human typing simulation pause
              const typingWait = Math.min(2500, Math.max(1000, replyText.length * 25));
              await new Promise((resolve) => setTimeout(resolve, typingWait));
              await sock.sendPresenceUpdate('paused', senderJid).catch(() => {});

              // Dispatch related reply to group (quoting sender's message)
              const sendOptions = settings.groupQuoteOriginal !== false ? { quoted: msg } : {};
              await sock.sendMessage(senderJid, { text: replyText }, sendOptions);
              groupCooldownMap.set(senderJid, Date.now());

              console.log(`[Baileys Group] ✅ Group auto-reply delivered to ${senderJid}: "${replyText.substring(0, 60)}..."`);

              // Save audit log & context
              await MessageLog.create({
                sender: `${senderName} [Group: ${senderJid}]`,
                messageIn: messageText,
                messageOut: replyText,
                status: 'GROUP_REPLY_SENT',
                routingCategory: 'GROUP_CHAT',
                routingIntent: settings.groupReplyMode === 'MENTION_ONLY' ? 'GROUP_MENTION_TRIGGER' : 'GROUP_AUTO_REPLY',
                metaMessageId: msg.key?.id || `baileys_grp_${Date.now()}`,
              });

              await recordMessageExchange(`group_${senderJid}`, `${senderName}: ${messageText}`, replyText).catch(() => {});
            } catch (grpErr) {
              console.error('[Baileys Group] Error generating/sending group reply:', grpErr.message);
            }

            continue; // Group message handled! Proceed to next message
          }

          // Always prefer Baileys' resolved real phone number (senderPhone) over raw @lid JIDs
          const normalizedSenderPhone =
            normalizeToE164(senderPhone) ||
            normalizeToE164(senderJid) ||
            senderPhone;
          const cleanSender = normalizedSenderPhone.replace(/\D/g, '');

          // Look up contact in WhitelistContact model using E.164 normalization
          let matchedContact = null;
          try {
            const allContacts = await WhitelistContact.find();
            matchedContact = findMatchingWhitelistContact(allContacts, normalizedSenderPhone);
          } catch (cErr) {
            console.warn('[Baileys] Contact lookup warning:', cErr.message);
          }

          // Strict Whitelist Mode, Personal AI Mode & Per-Number Auto-Reply Gate
          const isPersonalAiOnly = Boolean(settings.personalAiOnlyMode);
          const isStrictWhitelist = Boolean(settings.strictWhitelistMode) || isPersonalAiOnly;
          const isAutoReplyAll = !isStrictWhitelist && !isPersonalAiOnly && Boolean(settings.autoReplyAll);
          const rawAllowed = settings.allowedPhoneNumber || '';
          const allowedList = rawAllowed
            .split(/[,;\n\s]+/)
            .map((num) => normalizeToE164(num).replace(/\D/g, ''))
            .filter((num) => num.length >= 7 && num !== '1234567890');

          const isAllowedByString = allowedList.some(
            (allowed) => cleanSender === allowed || cleanSender.endsWith(allowed) || allowed.endsWith(cleanSender)
          );

          // Strict Personal AI Mode: drop any non-Personal-AI sender without invoking AI
          if (isPersonalAiOnly && (!matchedContact || !matchedContact.personalAi?.enabled)) {
            console.log(`[Baileys] 💖 Message from ${normalizedSenderPhone} silently dropped (Personal AI Mode ON - contact not enabled for Personal AI).`);
            try {
              await MessageLog.create({
                sender: normalizedSenderPhone,
                messageIn: messageText,
                messageOut: '[Silently Ignored - Personal AI Mode ON]',
                status: 'IGNORED_PERSONAL_AI_ONLY',
                metaMessageId: msg.key.id || `baileys_${Date.now()}`,
              });
            } catch (_) {}
            continue;
          }

          if ((isStrictWhitelist && !matchedContact) || (!isAutoReplyAll && !matchedContact && !isAllowedByString && (allowedList.length > 0 || rawAllowed.trim() !== ''))) {
            console.log(`[Baileys] 🔒 Message from ${normalizedSenderPhone} ignored (${isStrictWhitelist ? 'Strict Whitelist Mode ON' : 'not in whitelist and Auto-Reply All is OFF'}).`);
            try {
              await MessageLog.create({
                sender: normalizedSenderPhone,
                messageIn: messageText,
                messageOut: isStrictWhitelist
                  ? '[Silently Ignored - Strict Whitelist Mode ON]'
                  : '[Silently Ignored - Sender not in whitelist]',
                status: 'IGNORED_PHONE_MISMATCH',
                metaMessageId: msg.key.id || `baileys_${Date.now()}`,
              });
            } catch (ignoreDbErr) {}
            continue;
          }

          // Per-number Auto-Reply toggle check
          if (matchedContact && matchedContact.autoReplyEnabled === false) {
            console.log(`[Baileys] ⏸️ Auto-reply is OFF for whitelisted contact ${matchedContact.name || normalizedSenderPhone}. Skipping AI reply.`);
            try {
              await MessageLog.create({
                sender: normalizedSenderPhone,
                messageIn: messageText,
                messageOut: '[Skipped - Per-contact Auto-Reply is OFF]',
                status: 'IGNORED_CONTACT_AUTO_REPLY_OFF',
                metaMessageId: msg.key.id || `baileys_${Date.now()}`,
              });
            } catch (skipErr) {}
            continue;
          }

          // 🗓️ HOLIDAY OVERRIDE & OPERATING SCHEDULE ENFORCEMENT (Strict Precedence)
          const timingConfig = settings.timingAutomation || {};
          const seqToken = nextSequenceToken(normalizedSenderPhone);
          const holidayCheck = evaluateHolidayOverride(timingConfig, new Date());

          if (holidayCheck.isOverride) {
            if (holidayCheck.mode === 'SILENT_HOLD') {
              console.log(`[TimingEngine] 🛑 Holiday Override (${holidayCheck.holiday?.name}): SILENT_HOLD for ${normalizedSenderPhone}.`);
              try {
                await MessageLog.create({
                  sender: normalizedSenderPhone,
                  messageIn: messageText,
                  messageOut: `[Held silently - Holiday Override: ${holidayCheck.holiday?.name || 'Holiday'}]`,
                  status: 'HOLIDAY_HOLD',
                  routingCategory: 'HOLIDAY_OVERRIDE',
                  metaMessageId: msg.key.id || `baileys_${Date.now()}`,
                });
              } catch (_) {}
              continue;
            }
            if (holidayCheck.mode === 'GREETING' && holidayCheck.message) {
              console.log(`[TimingEngine] 🎉 Holiday Override (${holidayCheck.holiday?.name}): Sending custom greeting to ${normalizedSenderPhone}.`);
              await sock.sendMessage(senderJid, { text: holidayCheck.message });
              try {
                await MessageLog.create({
                  sender: normalizedSenderPhone,
                  messageIn: messageText,
                  messageOut: holidayCheck.message,
                  status: 'PROCESSED',
                  routingCategory: 'HOLIDAY_OVERRIDE',
                  routingIntent: holidayCheck.holiday?.name || 'HOLIDAY_GREETING',
                  metaMessageId: msg.key.id || `baileys_${Date.now()}`,
                });
              } catch (_) {}
              continue;
            }
          } else {
            const schedCheck = evaluateOperatingSchedule(timingConfig, new Date());
            if (!schedCheck.isWithinWindow) {
              if (schedCheck.action === 'SILENT_QUEUE') {
                console.log(`[TimingEngine] 🌙 Off-hours (${schedCheck.parts.hhmm}): Queued silently for ${normalizedSenderPhone}.`);
                try {
                  await MessageLog.create({
                    sender: normalizedSenderPhone,
                    messageIn: messageText,
                    messageOut: `[Queued silently - Off-hours (${schedCheck.parts.hhmm})]`,
                    status: 'OFF_HOURS_QUEUED',
                    routingCategory: 'SCHEDULE',
                    metaMessageId: msg.key.id || `baileys_${Date.now()}`,
                  });
                } catch (_) {}
                continue;
              }
              if (schedCheck.action === 'OOO_REPLY' && schedCheck.message) {
                console.log(`[TimingEngine] 🌙 Off-hours (${schedCheck.parts.hhmm}): Sending OOO reply to ${normalizedSenderPhone}.`);
                await sock.sendMessage(senderJid, { text: schedCheck.message });
                try {
                  await MessageLog.create({
                    sender: normalizedSenderPhone,
                    messageIn: messageText,
                    messageOut: schedCheck.message,
                    status: 'PROCESSED',
                    routingCategory: 'OFF_HOURS_OOO',
                    metaMessageId: msg.key.id || `baileys_${Date.now()}`,
                  });
                } catch (_) {}
                continue;
              }
            }
          }

          if (isAutoReplyAll && !matchedContact && !isAllowedByString) {
            console.log(`[Baileys] 🌐 Auto-Reply All is ACTIVE: Processing incoming message from unlisted contact ${normalizedSenderPhone}.`);
          }

          // 📍 IF ADMIN / WASIM SENDS A LOCATION PIN VIA WHATSAPP, UPDATE BOT GPS STATE!
          if (locationMsg && locationMsg.degreesLatitude && locationMsg.degreesLongitude) {
            const isAdmin =
              cleanSender === (connectedPhoneNumber ? connectedPhoneNumber.replace(/\D/g, '') : '') ||
              (allowedList.length > 0 && allowedList.some((al) => cleanSender.includes(al) || al.includes(cleanSender)));

            if (isAdmin) {
              console.log(`[Baileys] 📍 Admin sent Location Pin via WhatsApp. Updating bot live location...`);
              const updated = await updateLocationCoordinates({
                latitude: locationMsg.degreesLatitude,
                longitude: locationMsg.degreesLongitude,
                accuracy: locationMsg.accuracyInMeters || 10,
                name: locationMsg.name || "Wasim Khan's Location",
                address: locationMsg.address,
                updatedBy: 'whatsapp_pin',
              });

              await sock.sendMessage(senderJid, {
                text: `✅ *Live GPS Location Updated Successfully!*\n\n📍 *Address:* ${updated.address}\n🗺️ *Coordinates:* ${updated.latitude.toFixed(4)}, ${updated.longitude.toFixed(4)}\n\nAb jab bhi koi client ya dost 'kaha ho' puchega, bot ye live location pin share karega.`,
              });
              continue;
            }
          }

          // 🤫 Check if session is paused due to Owner Inactivity Timer (Owner recently sent a message)
          const inactivityStatus = await checkOwnerInactivityStatus(senderPhone);
          if (inactivityStatus.isPaused) {
            console.log(
              `[Baileys] 🤫 Automated replies PAUSED for ${senderPhone} due to recent owner activity (${inactivityStatus.remainingMinutes}m remaining). Keeping bot silent.`
            );
            try {
              await MessageLog.create({
                sender: senderPhone,
                messageIn: messageText,
                messageOut: `[Auto-replies paused - Owner active (${inactivityStatus.remainingMinutes}m remaining)]`,
                status: 'PAUSED_OWNER_ACTIVE',
                routingCategory: 'OWNER_ACTIVE',
                routingIntent: 'OWNER_INACTIVITY_PAUSE',
                metaMessageId: msg.key.id || `baileys_${Date.now()}`,
              });
            } catch (pErr) {}
            continue;
          }

          // 📊 CHECK PER-CONTACT & GLOBAL MAX MESSAGE LIMIT (AUTO-CAP CONTROLLER)
          const contactCountInfo = await getContactMessageCountInfo(senderPhone, matchedContact, settings);
          const effectiveLimit = contactCountInfo.effectiveLimit;
          const currentMsgCount = contactCountInfo.currentCount;

          if (contactCountInfo.isCapReached) {
            // Check if farewell message has already been delivered to this contact
            if (!contactCountInfo.isFarewellSent) {
              const farewellText = resolveFarewellClosingMessage(matchedContact, settings);
              console.log(`[Baileys] 🏁 Max message limit reached for ${senderPhone} (${currentMsgCount}/${effectiveLimit}). Sending farewell message now...`);
              try {
                await sock.sendPresenceUpdate('composing', senderJid);
                await new Promise((resolve) => setTimeout(resolve, 1000));
                await sock.sendPresenceUpdate('paused', senderJid);
                await sock.sendMessage(senderJid, { text: farewellText });
                console.log(`[Baileys] ✅ Auto-Closing Farewell delivered to ${senderPhone}: "${farewellText.substring(0, 60)}..."`);

                await markContactFarewellSent(senderPhone, matchedContact);

                await MessageLog.create({
                  sender: senderPhone,
                  messageIn: messageText,
                  messageOut: farewellText,
                  status: 'CAP_CLOSING_SENT',
                  metaMessageId: msg.key.id || `baileys_${Date.now()}`,
                });
                await recordMessageExchange(senderPhone, messageText, farewellText);
              } catch (farewellErr) {
                console.warn(`[Baileys] Failed to dispatch farewell message to ${senderPhone}:`, farewellErr.message);
              }
            } else {
              console.log(`[Baileys] 🛑 MAX MESSAGE LIMIT REACHED (${currentMsgCount}/${effectiveLimit}) for ${senderPhone}. Farewell was already sent. Skipping automated reply.`);
              try {
                await MessageLog.create({
                  sender: senderPhone,
                  messageIn: messageText,
                  messageOut: `[Auto-Cap Reached (${currentMsgCount}/${effectiveLimit}) - AI response skipped]`,
                  status: 'CAP_REACHED',
                  metaMessageId: msg.key.id || `baileys_${Date.now()}`,
                });
              } catch (capLogErr) {}
            }
            continue;
          }

          // Check if Personal Conversation AI Manual Human Takeover is active
          if (matchedContact?.personalAi?.enabled && matchedContact?.personalAi?.manualTakeover) {
            console.log(`[Baileys] 🛑 Personal AI Manual Human Takeover active for ${senderPhone} (${matchedContact.name || 'VIP'}). AI response paused.`);
            try {
              await MessageLog.create({
                sender: senderPhone,
                messageIn: messageText,
                messageOut: '[Personal AI Manual Takeover Active - Human handling conversation]',
                status: 'PAUSED_FOR_AGENT',
                metaMessageId: msg.key.id || `baileys_${Date.now()}`,
              });
            } catch (pAiErr) {}
            continue;
          }

          // Check if session is paused for Live Agent
          const isPausedForAgent = await isSessionHandedOff(senderPhone);
          if (isPausedForAgent) {
            console.log(`[Baileys] 🛑 Automated replies PAUSED for ${senderPhone} (Live Agent Mode Active).`);
            try {
              await MessageLog.create({
                sender: senderPhone,
                messageIn: messageText,
                messageOut: '[Automated responses paused - Live agent active]',
                status: 'PAUSED_FOR_AGENT',
                metaMessageId: msg.key.id || `baileys_${Date.now()}`,
              });
            } catch (pErr) {}
            continue;
          }

          // Check if user explicitly typed 'agent' or 'human' keyword
          const requestedAgent = detectAgentKeyword(messageText);
          if (requestedAgent) {
            console.log(`[Baileys] 🚨 Live Agent requested by ${senderPhone} via keyword ("${messageText}"). Pausing automated responses.`);
            await activateHandover(senderPhone, 'KEYWORD_AGENT');

            const isEnglishQuery = /^[a-zA-Z0-9\s.,!?'"()-]+$/.test(messageText) && !/\b(kya|bhai|bolo|karo|nahi)\b/i.test(messageText);
            const handoverReply = isEnglishQuery
              ? "I am connecting you with our live agent team immediately. Automated responses have been paused. A team member will assist you shortly."
              : "Main aapko hamari live team se connect kar raha hoon. AI replies pause kar diye gaye hain, hamari team aapse jald hi rabta karegi.";

            try {
              await sock.sendMessage(senderJid, { text: handoverReply });
              await MessageLog.create({
                sender: senderPhone,
                messageIn: messageText,
                messageOut: handoverReply,
                status: 'AGENT_HANDOFF_TRIGGERED',
                metaMessageId: msg.key.id || `baileys_${Date.now()}`,
              });
              await recordMessageExchange(senderPhone, messageText, handoverReply);
            } catch (hErr) {}
            continue;
          }

          // Check if user is in game mode or triggering game mode (/game, /exit, number pick, game turns)
          const gameTurnResult = await processGameTurn(senderPhone, messageText);
          if (gameTurnResult.handled && gameTurnResult.replyText) {
            console.log(`[Baileys] 🎮 Game turn processed for ${senderPhone}. Sending response.`);
            try {
              await sock.readMessages([msg.key]);
              await sock.sendPresenceUpdate('composing', senderJid);
              await new Promise((resolve) => setTimeout(resolve, 800));
              await sock.sendPresenceUpdate('paused', senderJid);
              await sock.sendMessage(senderJid, { text: gameTurnResult.replyText });

              await MessageLog.create({
                sender: senderPhone,
                messageIn: messageText,
                messageOut: gameTurnResult.replyText,
                status: 'PROCESSED',
                metaMessageId: msg.key.id || `baileys_${Date.now()}`,
              });
              await recordMessageExchange(senderPhone, messageText, gameTurnResult.replyText);
            } catch (gErr) {
              console.error('[Baileys] Error sending game response:', gErr.message);
            }
            continue;
          }

          // 📍 REAL-TIME GPS & LOCATION INTENT HANDLER ("kaha ho", "where are you", "location bhejo")
          const isLocationQuery = detectLocationQuery(messageText);
          if (isLocationQuery) {
            const locState = await getCurrentLocation();
            if (locState && locState.isLiveTrackingActive) {
              const isWhitelisted = Boolean(matchedContact);
              const allowExact = locState.shareWithAll || isWhitelisted;
              console.log(`[Baileys] 📍 Location query detected from ${senderPhone} ("${messageText}"). Sharing ${allowExact ? 'exact live GPS pin' : 'general location'}.`);

              try {
                // Step 1: Human reading simulation
                await sock.readMessages([msg.key]);
                await sock.sendPresenceUpdate('composing', senderJid);
                await new Promise((resolve) => setTimeout(resolve, 1500));

                let sentSummary = '';

                if (allowExact) {
                  // Send Native WhatsApp Interactive Map Pin
                  await sock.sendMessage(senderJid, {
                    location: {
                      degreesLatitude: locState.latitude,
                      degreesLongitude: locState.longitude,
                      name: locState.name || "Wasim Khan's Current Location",
                      address: locState.address || 'Live Location',
                    },
                  });

                  // Send accompanying friendly text message
                  const replyMsg = buildLocationTextMessage(locState, isWhitelisted);
                  await new Promise((resolve) => setTimeout(resolve, 800));
                  await sock.sendMessage(senderJid, { text: replyMsg });
                  sentSummary = `[Sent Native Map Pin: ${locState.address}]`;
                } else {
                  // General privacy-safe response for non-whitelisted contacts
                  const generalMsg = locState.generalLocationDescription || 'Wasim bhai abhi meeting / office me busy hain. Kuch der me aapse baat karenge.';
                  await sock.sendMessage(senderJid, { text: generalMsg });
                  sentSummary = generalMsg;
                }

                await sock.sendPresenceUpdate('paused', senderJid);

                await MessageLog.create({
                  sender: senderPhone,
                  messageIn: messageText,
                  messageOut: sentSummary,
                  status: 'LOCATION_SENT',
                  metaMessageId: msg.key.id || `baileys_${Date.now()}`,
                });

                await recordMessageExchange(senderPhone, messageText, sentSummary);

                // Increment message counter if limit applies
                if (matchedContact) {
                  matchedContact.messagesSentCount = (matchedContact.messagesSentCount || 0) + 1;
                  await matchedContact.save().catch(() => {});
                }
              } catch (locSendErr) {
                console.error('[Baileys] Error sending location reply:', locSendErr.message);
              }
              continue;
            }
          }

          // Process attached media (PDF or Image) with token efficiency optimizations
          let processedMedia = null;
          if (mediaDetails) {
            try {
              console.log(`[Baileys] 📥 Downloading attached media (${mediaDetails.mimeType})...`);
              const mediaBuffer = await downloadMediaMessage(
                msg,
                'buffer',
                {},
                {
                  logger: pino({ level: 'silent' }),
                  reuploadRequest: sock.updateMediaMessage,
                }
              );

              if (mediaBuffer && mediaBuffer.length > 0) {
                // 🎙️ Transcribe incoming voice notes & audio messages with Deepgram Nova-2
                if (mediaDetails.type === 'audio') {
                  try {
                    const trans = await transcribeAudioWithDeepgram(mediaBuffer, mediaDetails.mimeType);
                    if (trans.success && trans.transcript) {
                      messageText = trans.transcript;
                      console.log(`[Baileys] 🎙️ Audio transcribed via Deepgram: "${messageText}"`);
                    }
                  } catch (transErr) {
                    console.warn('[Baileys] Deepgram transcription note:', transErr.message);
                  }
                }

                // ✂️ Intercept photo background removal request ("background hata do" / "/bgremove")
                if (mediaDetails.type === 'image' && isBackgroundRemovalRequested(messageText, mediaDetails)) {
                  console.log(`[Baileys] ✂️ Photo background removal requested by ${senderPhone}...`);
                  try {
                    const bgRes = await removeImageBackground(mediaBuffer);
                    if (bgRes.success && bgRes.transparentBuffer) {
                      await sock.sendMessage(senderJid, {
                        image: bgRes.transparentBuffer,
                        mimetype: 'image/png',
                        caption: '✅ *Background Successfully Removed!* (Transparent PNG)',
                      });
                      console.log(`[Baileys] ✅ Transparent PNG delivered to ${senderPhone}`);
                      await MessageLog.create({
                        sender: senderPhone,
                        messageIn: messageText,
                        messageOut: '[Background Removed - Transparent PNG sent]',
                        status: 'IMAGE_BG_REMOVED',
                        routingCategory: 'IMAGE_TOOL',
                        routingIntent: 'REMOVE_BG',
                        metaMessageId: msg.key.id || `baileys_${Date.now()}`,
                      });
                      continue;
                    } else if (bgRes.isQuotaExhausted) {
                      replyText = '⚠️ *Photo Background Remover:*\nBackground removal free quota is currently exhausted. Hum jald hi nayi credits add karenge!';
                    }
                  } catch (bgErr) {
                    console.warn('[Baileys] Background removal error:', bgErr.message);
                  }
                }

                processedMedia = await processIncomingMedia({
                  buffer: mediaBuffer,
                  mimeType: mediaDetails.mimeType,
                  filename: mediaDetails.fileName,
                  caption: mediaDetails.caption || (messageText.startsWith('[Sent ') ? '' : messageText),
                });
                console.log(`[Baileys] 📎 Processed incoming media: ${processedMedia.mediaType} (${processedMedia.tokenOptimizationSummary})`);
              }
            } catch (mediaErr) {
              console.warn(`[Baileys] Error processing incoming media:`, mediaErr.message);
            }
          }

          // Pre-fetch chat history to evaluate first message greeting and conversation memory
          const isPersonalAiContact = Boolean(matchedContact?.personalAi?.enabled);
          const isMemoryAllowed = isPersonalAiContact
            ? (matchedContact.personalAi.memoryEnabled !== false)
            : true;
          let chatHistory = [];
          if (isMemoryAllowed) {
            try {
              chatHistory = await getGeminiChatHistory(senderPhone);
            } catch (hErr) {
              console.warn('[Baileys] Chat history fetch note:', hErr.message);
            }
          }
          const isFirstMessage = !chatHistory || chatHistory.length === 0;

          // Build isolated dynamic persona & tone directive tailored for this active contact with real-time style mirroring
          const persona = resolveContactPersona(matchedContact);
          const dynamicPrompt = buildDynamicPersonaPrompt(
            settings.systemPrompt,
            matchedContact,
            senderPhone,
            messageText,
            processedMedia,
            isAutoReplyAll,
            settings.wasimProfile,
            isFirstMessage
          );
          const contactDisplayName = matchedContact?.name || matchedContact?.relationship || senderPhone;
          if (matchedContact?.personalAi?.enabled) {
            console.log(`[Baileys] 💖 PERSONAL CONVERSATION AI ACTIVE for ${contactDisplayName} (Personality: ${matchedContact.personalAi.personality || 'NATURAL_WASIM'}${matchedContact.personalAi.muskanFamilyMode?.enabled ? ' | Muskan & Family Mode' : ''})`);
          } else if (matchedContact?.styleProfile?.hasCustomStyle) {
            console.log(`[Baileys] 🧬 EXCLUSIVE CHAT STYLE ACTIVE for ${contactDisplayName} (${matchedContact.styleProfile.tone || 'Learned'})`);
          } else {
            console.log(`[Baileys] 👤 Active Contact: ${contactDisplayName} | Persona Tone: [${persona.label}]`);
          }

          // 🛡️ ANTI-BAN HUMAN SIMULATION PIPELINE (4 STEPS)
          const isAntiBanActive = settings.humanSimulationEnabled ?? true;
          const minDelay = settings.minReadingDelayMs ?? 2000;
          const maxDelay = settings.maxReadingDelayMs ?? 6000;
          const typingCPM = settings.typingSpeedCPM ?? 250;

          // STEP 1: Message Arrival & Blue Tick (Read Receipt)
          try {
            await sock.readMessages([msg.key]);
          } catch (readErr) {
            // non-fatal
          }

          // STEP 2: Calculated Human Reading Delay
          if (isAntiBanActive) {
            // Random reading pause proportional to incoming text length (2s - 4s)
            const incomingLen = messageText.length;
            const rawReadTime = Math.min(3500, Math.max(1500, incomingLen * 40));
            const readJitter = Math.floor(Math.random() * 600) - 300; // ±300ms natural human variance
            const finalReadDelay = Math.max(minDelay, Math.min(maxDelay, rawReadTime + readJitter));

            console.log(`[Anti-Ban Shield] 👁️ Simulating human reading pause for ${senderPhone} (${finalReadDelay}ms)...`);
            await new Promise((resolve) => setTimeout(resolve, finalReadDelay));
          }

          // STEP 3: Typing Presence Simulation ("typing..." status)
          try {
            await sock.sendPresenceUpdate('composing', senderJid);
          } catch (presenceErr) {
            // non-fatal
          }

          const typingStartTime = Date.now();

          // Fetch active schedule auto-reply if present
          let replyText = null;
          let matchedSchedule = null;

          try {
            matchedSchedule = await checkActiveSchedule(new Date(), matchedContact?.relationship, senderPhone);
            if (matchedSchedule) {
              console.log(`[Baileys] 📅 Active schedule matched: "${matchedSchedule.title}" -> Using scheduled auto-reply.`);
              replyText = matchedSchedule.autoReplyText;
            }
          } catch (scheduleErr) {
            console.warn('[Baileys] Error checking schedule:', scheduleErr.message);
          }

          let routingCategory = matchedSchedule ? 'SCHEDULE' : 'COMPLEX';
          let routingIntent = matchedSchedule ? 'SCHEDULED_EVENT' : 'AI_COMPLEX';

          // 🛑 1. PROFANITY & ABUSE DETECTION INTERCEPT (Owner-Predefined Reply)
          // NEVER intercept Personal Conversation AI contacts - Personal AI handles conversations with dignity and adab
          const isProfanityFilterActive = settings.profanityFilterEnabled ?? true;
          if (!replyText && isProfanityFilterActive && !matchedContact?.personalAi?.enabled) {
            const profanityResult = detectProfanity(messageText, settings.customProfanityKeywords || []);
            if (profanityResult.hasProfanity) {
              const strikeInfo = handleProfanityStrike(senderPhone, profanityResult.detectedWord, settings, isAutoReplyAll);
              console.log(`[Baileys] 🛑 ABUSE / PROFANITY DETECTED from ${senderPhone} (Word: "${profanityResult.detectedWord}", Strike: ${strikeInfo.strike}, Action: ${strikeInfo.action}). Intercepting.`);
              replyText = strikeInfo.replyText;
              routingCategory = 'PROFANITY';
              routingIntent = strikeInfo.strike === 1 ? 'PROFANITY_FIRST_WARNING' : `PROFANITY_RETALIATION_STRIKE_${strikeInfo.strike}`;
            }
          }

          // 🎨 2. HUGGING FACE TEXT-TO-IMAGE GENERATION INTERCEPT
          let generatedImageResult = null;
          const isImageGenActive = settings.imageGenerationEnabled ?? true;
          if (!replyText && isImageGenActive) {
            const imagePromptExtraction = extractImagePrompt(messageText);
            if (imagePromptExtraction.isImageRequest && imagePromptExtraction.prompt) {
              console.log(`[Baileys] 🎨 Image generation request identified from ${senderPhone}: "${imagePromptExtraction.prompt}"`);
              try {
                // Send "Generating image..." status note to WhatsApp chat
                const waitNotice = settings.imageGenerationNotice || '🎨 Creating your image with AI, please wait a moment...';
                await sock.sendMessage(senderJid, { text: waitNotice });

                // Call Pollinations AI (primary) with automatic Hugging Face fallback
                generatedImageResult = await generateImageWithFallback(
                  imagePromptExtraction.prompt,
                  settings.imageGenerationModel || 'black-forest-labs/FLUX.1-schnell'
                );

                replyText = `🎨 *Generated Image for:* "${imagePromptExtraction.prompt}"\n⚡ *Model:* ${generatedImageResult.model} (${generatedImageResult.durationSeconds}s)`;
                routingCategory = 'IMAGE_GEN';
                routingIntent = generatedImageResult.provider === 'POLLINATIONS' ? 'TEXT_TO_IMAGE_POLLINATIONS' : 'TEXT_TO_IMAGE_FLUX';
              } catch (imgGenErr) {
                console.error('[Baileys] Image generation failed:', imgGenErr.message);
                replyText = `Maaf kijiye, image create karne me dikkat aayi: ${imgGenErr.message}`;
              }
            }
          }

          // 📰 3. REAL-TIME WORLD NEWS INTERCEPT (World News API)
          const isNewsActive = settings.newsEnabled ?? true;
          if (!replyText && isNewsActive) {
            const newsQuery = extractNewsQuery(messageText);
            if (newsQuery.isNewsRequest) {
              console.log(`[Baileys] 📰 Real-time news request identified from ${senderPhone}: "${newsQuery.topic || 'Top Headlines'}"`);
              try {
                const newsData = await fetchRealTimeNews({
                  text: newsQuery.topic,
                  country: settings.newsDefaultCountry || 'in',
                  language: settings.newsDefaultLanguage || 'en',
                  number: settings.newsMaxArticles || 3,
                });

                if (newsData.success && newsData.articles && newsData.articles.length > 0) {
                  replyText = formatNewsForWhatsApp(
                    newsData.articles,
                    newsQuery.topic || 'Top Headlines',
                    settings.newsDefaultCountry || 'in'
                  );
                  routingCategory = 'NEWS';
                  routingIntent = newsQuery.topic ? `NEWS_SEARCH:${newsQuery.topic.substring(0, 30)}` : 'NEWS_TOP_HEADLINES';
                }
              } catch (newsErr) {
                console.error('[Baileys] Real-time news fetch failed:', newsErr.message);
              }
            }
          }

          // 🔍 4. GOOGLE PROGRAMMABLE SEARCH ENGINE INTERCEPT
          const isGoogleSearchActive = settings.googleSearchEnabled ?? true;
          if (!replyText && isGoogleSearchActive) {
            const searchExtraction = extractSearchQuery(messageText);
            if (searchExtraction.isSearchRequest && searchExtraction.query) {
              console.log(`[Baileys] 🔍 Google Search request identified from ${senderPhone}: "${searchExtraction.query}"`);
              try {
                const searchResult = await searchGoogle(searchExtraction.query, {
                  cx: settings.googleSearchCx || process.env.GOOGLE_SEARCH_CX || '8002fdf14f0bb4998',
                  apiKey: settings.googleSearchApiKey || process.env.GOOGLE_SEARCH_API_KEY || process.env.GEMINI_API_KEY,
                  num: settings.googleSearchMaxResults || 4,
                });

                if (searchResult.success && searchResult.items && searchResult.items.length > 0) {
                  replyText = formatSearchResultsForWhatsApp(searchResult, searchExtraction.query);
                  routingCategory = 'GOOGLE_SEARCH';
                  routingIntent = `SEARCH:${searchExtraction.query.substring(0, 30)}`;
                } else if (!searchResult.success && searchResult.error) {
                  console.warn('[Baileys] Google Search API note:', searchResult.error);
                }
              } catch (searchErr) {
                console.error('[Baileys] Google Search failed:', searchErr.message);
              }
            }
          }

          // 🚀 5. NASA OPEN APIS INTERCEPT (APOD & Asteroid Tracker)
          if (!replyText) {
            const nasaReq = extractNasaRequest(messageText);
            if (nasaReq.isNasaRequest) {
              console.log(`[Baileys] 🚀 NASA Space request identified from ${senderPhone}: [Type: ${nasaReq.type}]`);
              try {
                if (nasaReq.type === 'APOD') {
                  const apodData = await fetchNasaApod();
                  if (apodData.success) {
                    const caption = formatNasaApodForWhatsApp(apodData);
                    if (apodData.mediaType === 'image' && apodData.imageUrl) {
                      try {
                        await sock.sendMessage(senderJid, {
                          image: { url: apodData.imageUrl },
                          caption,
                        });
                        await MessageLog.create({
                          sender: senderPhone,
                          messageIn: messageText,
                          messageOut: `[NASA APOD Image sent] ${apodData.title}`,
                          status: 'SENT',
                          routingCategory: 'NASA_SPACE',
                          routingIntent: 'NASA_APOD_IMAGE',
                        });
                        return;
                      } catch (imgSendErr) {
                        console.warn('[Baileys] NASA direct image send failed, falling back to text:', imgSendErr.message);
                        replyText = caption;
                      }
                    } else {
                      replyText = caption;
                    }
                    routingCategory = 'NASA_SPACE';
                    routingIntent = 'NASA_APOD';
                  }
                } else if (nasaReq.type === 'ASTEROID') {
                  const neoData = await fetchNearEarthObjects();
                  replyText = formatNasaNeoForWhatsApp(neoData);
                  routingCategory = 'NASA_SPACE';
                  routingIntent = 'NASA_ASTEROIDS';
                }
              } catch (nasaErr) {
                console.error('[Baileys] NASA request error:', nasaErr.message);
              }
            }
          }

          // 🌦️ 6. REAL-TIME WEATHER FORECAST INTERCEPT (OpenWeatherMap)
          if (!replyText) {
            const weatherReq = extractWeatherQuery(messageText);
            if (weatherReq.isWeatherRequest && weatherReq.city) {
              console.log(`[Baileys] 🌦️ Weather request identified from ${senderPhone}: "${weatherReq.city}"`);
              try {
                const weatherData = await fetchCurrentWeather({ city: weatherReq.city });
                replyText = formatWeatherForWhatsApp(weatherData, weatherReq.city);
                routingCategory = 'WEATHER';
                routingIntent = `WEATHER:${weatherReq.city.substring(0, 25)}`;
              } catch (weatherErr) {
                console.error('[Baileys] Weather fetch error:', weatherErr.message);
              }
            }
          }

          // 🛡️ 7. VIRUSTOTAL URL SECURITY & SAFETY SCANNER
          if (!replyText) {
            const detectedUrls = extractUrlsFromText(messageText);
            if (detectedUrls.length > 0 && isSafetyCheckRequested(messageText)) {
              console.log(`[Baileys] 🛡️ Link security check requested by ${senderPhone} for: ${detectedUrls[0]}`);
              try {
                const scanReport = await scanUrlSafety(detectedUrls[0]);
                replyText = formatSafetyReportForWhatsApp(scanReport);
                routingCategory = 'SECURITY';
                routingIntent = 'VIRUSTOTAL_URL_SCAN';
              } catch (vtErr) {
                console.error('[Baileys] VirusTotal scan error:', vtErr.message);
              }
            }
          }

          // 🎵 8. SPOTIFY MUSIC & SONG DISCOVERY INTERCEPT
          if (!replyText) {
            const musicReq = extractSongQuery(messageText);
            if (musicReq.isMusicRequest && musicReq.query) {
              console.log(`[Baileys] 🎵 Music request identified from ${senderPhone}: "${musicReq.query}"`);
              try {
                const spotifyData = await searchSpotifyTracks(musicReq.query, 3);
                if (spotifyData.success && spotifyData.tracks && spotifyData.tracks.length > 0) {
                  replyText = formatSpotifyCardForWhatsApp(spotifyData.tracks, musicReq.query);
                  routingCategory = 'SPOTIFY_MUSIC';
                  routingIntent = `SONG:${musicReq.query.substring(0, 30)}`;
                }
              } catch (spotErr) {
                console.error('[Baileys] Spotify search error:', spotErr.message);
              }
            }
          }

          // 🌐 9. LIVE AI WEB SEARCH INTERCEPT (Tavily + Serper)
          if (!replyText) {
            const liveSearchReq = extractLiveSearchQuery(messageText);
            if (liveSearchReq.isSearchRequest && liveSearchReq.query) {
              console.log(`[Baileys] 🌐 Live web search request from ${senderPhone}: "${liveSearchReq.query}"`);
              try {
                const searchResults = await searchWebLive(liveSearchReq.query);
                if (searchResults.success) {
                  replyText = formatSearchSummaryForWhatsApp(searchResults, liveSearchReq.query);
                  routingCategory = 'LIVE_SEARCH';
                  routingIntent = `LIVE_SEARCH:${liveSearchReq.query.substring(0, 30)}`;
                }
              } catch (liveSearchErr) {
                console.error('[Baileys] Live search error:', liveSearchErr.message);
              }
            }
          }

          // 💹 10. REAL-TIME FINANCIAL MARKETS & CRYPTO RATES INTERCEPT
          if (!replyText) {
            const finReq = extractFinanceQuery(messageText);
            if (finReq.isFinanceRequest) {
              console.log(`[Baileys] 💹 Financial market request from ${senderPhone}: [${finReq.type}:${finReq.symbol}]`);
              try {
                const marketRate = await fetchMarketRate(finReq);
                if (marketRate.success) {
                  replyText = formatFinanceReportForWhatsApp(marketRate, finReq.query);
                  routingCategory = 'FINANCE';
                  routingIntent = `MARKET_RATE:${finReq.symbol}`;
                }
              } catch (finErr) {
                console.error('[Baileys] Financial rate fetch error:', finErr.message);
              }
            }
          }

          // 🍳 11. SPOONACULAR RECIPES & COOKING ASSISTANT
          if (!replyText) {
            const recipeReq = extractRecipeQuery(messageText);
            if (recipeReq.isRecipeRequest && recipeReq.dish) {
              console.log(`[Baileys] 🍳 Recipe request from ${senderPhone}: "${recipeReq.dish}"`);
              try {
                const recipeData = await fetchRecipe(recipeReq.dish);
                if (recipeData.success) {
                  replyText = formatRecipeForWhatsApp(recipeData, recipeReq.dish);
                  routingCategory = 'RECIPE';
                  routingIntent = `RECIPE:${recipeReq.dish.substring(0, 30)}`;
                }
              } catch (recErr) {
                console.error('[Baileys] Recipe fetch error:', recErr.message);
              }
            }
          }

          // Message Classification & Routing (Bypassed completely when Auto-Reply All or Personal AI is enabled)
          if (!replyText && !processedMedia && !isAutoReplyAll && !matchedContact?.personalAi?.enabled) {
            try {
              const classification = await classifyMessage(messageText, matchedContact, isAutoReplyAll);
              if (classification.category === 'ROUTINE' && classification.templateReply) {
                console.log(`[Baileys] ⚡ Routine message identified: [${classification.intentKey}] -> Instant predefined template reply.`);
                replyText = classification.templateReply;
                routingCategory = 'ROUTINE';
                routingIntent = classification.intentKey;
              } else {
                console.log(`[Baileys] 🤖 Complex query identified: [${classification.intentKey}] -> Routing to Gemini AI model.`);
                routingCategory = 'COMPLEX';
                routingIntent = classification.intentKey;
              }
            } catch (routeErr) {
              console.warn('[Baileys] Routing classification error:', routeErr.message);
            }
          }

          // Generate AI response using Multi-Model Router (Groq + Cloudflare + Gemini + Pinecone)
          let failResult = null;
          let activeAiProvider = 'GEMINI';
          if (!replyText) {
            try {
              const routerResult = await routeAndGenerateAiReply({
                userMessage: messageText,
                senderPhone,
                dynamicPrompt,
                chatHistory,
                mediaPayload: processedMedia,
                isPersonalAi: isPersonalAiContact,
              });

              replyText = routerResult.replyText;
              activeAiProvider = routerResult.provider;
              await resetFailedAttempts(senderPhone);

              // 🎨 Intercept Gemini-triggered image generation tag [GENERATE_IMAGE: <prompt>]
              const geminiImageMatch = replyText && replyText.match(/\[GENERATE_IMAGE:\s*([^\]]+)\]/i);
              if (geminiImageMatch && geminiImageMatch[1]) {
                const imagePrompt = geminiImageMatch[1].trim();
                replyText = replyText.replace(geminiImageMatch[0], '').trim();
                console.log(`[Baileys] 🎨 Gemini triggered image generation tag: "${imagePrompt}"`);
                try {
                  generatedImageResult = await generateImageWithFallback(
                    imagePrompt,
                    settings.imageGenerationModel || 'black-forest-labs/FLUX.1-schnell'
                  );
                  if (!replyText) {
                    replyText = `🎨 *Generated Image for:* "${imagePrompt}"`;
                  }
                  routingCategory = 'IMAGE_GEN';
                  routingIntent = generatedImageResult.provider === 'POLLINATIONS' ? 'GEMINI_POLLINATIONS_IMAGE' : 'GEMINI_FLUX_DIFFUSION';
                } catch (hfImgErr) {
                  console.error('[Baileys] Gemini-triggered image generation error:', hfImgErr.message);
                }
              }
            } catch (aiErr) {
              console.warn(`[Baileys] Gemini generation error:`, aiErr.message);
              failResult = await recordFailedAttempt(senderPhone);
              if (failResult.triggeredHandover) {
                console.log(`[Baileys] 🚨 AI failed after 3 attempts for ${senderPhone}. Pausing automated responses.`);
                replyText = "I apologize, but I am unable to properly resolve your query. I have notified our live agent team immediately and paused automated replies so a human can step in to assist you.";
              } else if (isAutoReplyAll) {
                // Do NOT send canned generic greetings when Auto-Reply All is enabled
                console.error(`[Baileys] ⚠️ AI pipeline failed for ${senderPhone} under Auto-Reply All; skipping static canned reply.`);
                replyText = null;
                routingCategory = 'COMPLEX';
                routingIntent = 'AI_GENERATION_FAILED';
              } else {
                if (persona.key === 'ROMANTIC') {
                  replyText = "Haan meri jaan! Bas abhi free hua. Khana khaya aapne? Sab theek?";
                } else if (persona.key === 'RESPECTFUL') {
                  replyText = "Pranam Bhabhi ji! Boliye, sab theek thaak? Main thoda sa busy tha, bataiye kya baat thi?";
                } else if (persona.key === 'CASUAL_SLANG') {
                  replyText = "Haan bhai bol na, kya scene hai? Sab sort hai?";
                } else if (persona.key === 'EMOTIONAL') {
                  replyText = "Haanji, main hamesha yahan hoon. Dil chhota mat karna, bataiye kya baat hai?";
                } else {
                  replyText = "Haanji, boliye kya haal chaal? Sab theek? Bataiye kya baat thi.";
                }
              }
            }
          }

          // Do not artificially strip words from dynamically adapted AI replies under Auto-Reply All

          // Dynamic Timing Engine (3s/5s/15s Delay Tiers + Jitter + 45–60 WPM Typing Pulse + Race Guard)
          if (timingConfig.enabled !== false && replyText) {
            const delayPlan = resolveResponseDelayPlan(messageText, replyText, timingConfig, {
              hasMedia: Boolean(processedMedia),
            });
            console.log(
              `[TimingEngine] ⏱️ Tier=${delayPlan.tier} (${delayPlan.baseDelayMs}ms -> ${delayPlan.effectiveDurationMs}ms @ ${delayPlan.simulatedWpm} WPM, ${delayPlan.pulseSegments.length} pulse(s)) for ${normalizedSenderPhone}`
            );
            const presenceResult = await executeTypingPresencePlan(
              sock,
              senderJid,
              delayPlan,
              normalizedSenderPhone,
              seqToken
            );
            if (presenceResult.abortedByNewerMessage) {
              console.log(`[TimingEngine] ⏭️ Stale delayed reply aborted for ${normalizedSenderPhone} (newer message arrived).`);
              continue;
            }
          } else if (isAntiBanActive) {
            const elapsedAiTime = Date.now() - typingStartTime;
            const replyLength = replyText?.length || 40;
            const msPerChar = 60000 / typingCPM;
            const rawTypingDuration = replyLength * msPerChar;
            const typingJitter = Math.floor(Math.random() * 800) - 400;
            const targetTypingDuration = Math.max(minDelay, Math.min(maxDelay, Math.round(rawTypingDuration + typingJitter)));
            const remainingTypingDelay = Math.max(500, targetTypingDuration - elapsedAiTime);

            console.log(`[Anti-Ban Shield] ⌨️ Simulating human typing rhythm for ${senderPhone} (${remainingTypingDelay}ms remaining)...`);
            await new Promise((resolve) => setTimeout(resolve, remainingTypingDelay));
          }

          // Pause typing presence right before sending
          try {
            await sock.sendPresenceUpdate('paused', senderJid);
          } catch (pErr) {
            // non-fatal
          }

          // Guard: if AI failed and no canned fallback was used, log error and skip sending empty text
          if (!replyText && !(generatedImageResult && generatedImageResult.buffer)) {
            console.warn(`[Baileys] ⚠️ Skipping dispatch for ${senderPhone}: no AI reply generated (canned fallbacks disabled).`);
            try {
              await MessageLog.create({
                sender: normalizedSenderPhone || senderPhone,
                messageIn: messageText,
                messageOut: '',
                status: 'ERROR',
                routingCategory: 'COMPLEX',
                routingIntent: 'AI_GENERATION_FAILED',
                errorMessage: 'AI generation failed; static canned fallback bypassed.',
                metaMessageId: msg.key.id || `baileys_${Date.now()}`,
              });
            } catch (_) {}
            continue;
          }

          // STEP 4: Natural Delivery (Dispatch WhatsApp Message, Image, or Voice Note)
          const isVoiceDesired = shouldReplyWithVoice(messageText, mediaDetails?.type === 'audio');

          if (generatedImageResult && generatedImageResult.buffer) {
            // Upload generated AI image to Cloudflare R2 cloud storage
            uploadMediaToR2(generatedImageResult.buffer, `flux_${Date.now()}.jpg`, 'image/jpeg', 'generated').catch(() => {});

            await sock.sendMessage(senderJid, {
              image: generatedImageResult.buffer,
              caption: replyText,
            });
            console.log(`[Anti-Ban Shield] 🎨 Native AI Image delivered to ${senderPhone}: "${generatedImageResult.prompt}"`);
          } else if (isVoiceDesired) {
            // Synthesize and send ultra-realistic voice note reply via Murf AI / ElevenLabs
            console.log(`[Baileys] 🗣️ Voice reply desired. Synthesizing audio voice note for ${senderPhone}...`);
            let voiceDelivered = false;
            try {
              const voiceRes = await synthesizeVoiceNote(replyText);
              if (voiceRes.success && voiceRes.audioBuffer) {
                await sock.sendMessage(senderJid, {
                  audio: voiceRes.audioBuffer,
                  mimetype: voiceRes.mimetype || 'audio/ogg; codecs=opus',
                  ptt: voiceRes.ptt !== false,
                });
                console.log(`[Anti-Ban Shield] 🎙️ Native WhatsApp Voice Note delivered to ${senderPhone} (${voiceRes.provider})`);
                voiceDelivered = true;
              }
            } catch (vSendErr) {
              console.warn('[Baileys] Voice note delivery notice:', vSendErr.message);
            }

            // Deliver text transcript alongside voice or as fallback
            await sock.sendMessage(senderJid, { text: replyText });
            console.log(`[Anti-Ban Shield] ✅ Message naturally delivered to ${senderPhone}: "${replyText.substring(0, 75)}..."`);
          } else {
            await sock.sendMessage(senderJid, { text: replyText });
            console.log(`[Anti-Ban Shield] ✅ Message naturally delivered to ${senderPhone}: "${replyText.substring(0, 75)}..."`);
          }

          // 🌲 Store interaction vector in Pinecone for semantic long-term memory
          storeConversationVector(senderPhone, messageText, replyText, {
            source: 'baileys_whatsapp',
            routingCategory,
          }).catch((pinStoreErr) => {
            console.warn('[Baileys] Pinecone vector store note:', pinStoreErr.message);
          });

          // Update message count for contact separately & check if limit reached
          const incResult = await incrementContactMessageCount(senderPhone, matchedContact, effectiveLimit);
          const updatedCount = incResult.currentCount;
          const reachedCapNow = incResult.reachedCapNow;

          if (reachedCapNow) {
            console.log(`[Baileys] 🔒 Auto-Cap Reached for ${senderPhone}: Sent ${updatedCount}/${effectiveLimit} messages. Auto-replies paused for this contact.`);
          }

          // 🎯 Send Farewell Auto-Closing Announcement when limit is reached!
          if (reachedCapNow && !incResult.isFarewellSent) {
            const closingText = resolveFarewellClosingMessage(matchedContact, settings);

            console.log(`[Baileys] 🏁 Sending Auto-Closing Announcement to ${senderPhone} (Limit ${updatedCount}/${effectiveLimit})...`);

            setTimeout(async () => {
              try {
                await sock.sendPresenceUpdate('composing', senderJid);
                await new Promise((resolve) => setTimeout(resolve, 1200));
                await sock.sendPresenceUpdate('paused', senderJid);
                await sock.sendMessage(senderJid, { text: closingText });
                console.log(`[Baileys] ✅ Auto-Closing Announcement delivered to ${senderPhone}: "${closingText.substring(0, 60)}..."`);

                await markContactFarewellSent(senderPhone, matchedContact);

                await MessageLog.create({
                  sender: senderPhone,
                  messageIn: `[Auto-Cap Limit (${updatedCount}/${effectiveLimit}) Final Trigger]`,
                  messageOut: closingText,
                  status: 'CAP_CLOSING_SENT',
                  metaMessageId: `closing_${Date.now()}`,
                });
                await recordMessageExchange(senderPhone, '[Limit Reached Announcement]', closingText);
              } catch (closingErr) {
                console.warn('[Baileys] Failed to dispatch closing farewell message:', closingErr.message);
              }
            }, 1800);
          }

          // Save to database message logs
          try {
            const logStatus = generatedImageResult
              ? 'IMAGE_GENERATED'
              : routingCategory === 'PROFANITY'
              ? 'PROFANITY_BLOCKED'
              : failResult?.triggeredHandover
              ? 'AGENT_HANDOFF_TRIGGERED'
              : 'PROCESSED';

            await MessageLog.create({
              sender: senderPhone,
              messageIn: processedMedia
                ? `${messageText} [Media: ${processedMedia.mediaType} - ${processedMedia.tokenOptimizationSummary}]`
                : messageText,
              messageOut: replyText,
              status: logStatus,
              mediaUrl: generatedImageResult?.publicUrl || null,
              routingCategory,
              routingIntent,
              metaMessageId: msg.key.id || `baileys_${Date.now()}`,
            });
          } catch (dbErr) {
            console.error('[Baileys] Error logging message to DB:', dbErr.message);
          }

          // Atomically record to capped ChatSession history (if memory enabled)
          const shouldRecordHistory = matchedContact?.personalAi?.enabled
            ? (matchedContact.personalAi.memoryEnabled !== false)
            : true;
          if (shouldRecordHistory) {
            try {
              await recordMessageExchange(senderPhone, messageText, replyText);
            } catch (histErr) {
              console.warn('[Baileys] Error recording chat history:', histErr.message);
            }
          }

          // Trigger CRM Lead Tagging & Sentiment Classification asynchronously
          try {
            analyzeAndTagContact(senderPhone, messageText).catch((crmErr) => {
              console.warn('[CRM Lead Board] Async classification note:', crmErr.message);
            });
          } catch (crmCallErr) {}
        } catch (msgErr) {
          console.error(`[Baileys] Error processing message from ${senderPhone}:`, msgErr.message);
        }
      }
    });

  } catch (error) {
    console.error('[Baileys] Initialization error:', error);
    connectionStatus = 'disconnected';
  } finally {
    isInitializing = false;
  }
}

function getStatus() {
  return {
    status: connectionStatus,
    qrCode: currentQrCode,
    connectedPhoneNumber: connectedPhoneNumber,
  };
}

async function logout() {
  try {
    if (sock) {
      await sock.logout();
    }
  } catch (err) {
    console.warn('[Baileys] Sock logout warning:', err.message);
  }
  try {
    if (fs.existsSync(authPath)) {
      fs.rmSync(authPath, { recursive: true, force: true });
    }
  } catch (err) {
    console.warn('[Baileys] File cleanup warning:', err.message);
  }
  connectionStatus = 'disconnected';
  connectedPhoneNumber = null;
  currentQrCode = null;
  setTimeout(() => initBaileys(true), 1500);
  return { success: true, message: 'Logged out successfully.' };
}

/**
 * Sends a direct WhatsApp message to a phone number using the active Baileys socket
 */
async function sendBaileysMessage(toPhone, text) {
  if (!sock || connectionStatus !== 'connected') {
    throw new Error(`Baileys WhatsApp Web socket is not currently connected (status: ${connectionStatus})`);
  }
  const clean = String(toPhone || '').replace(/\D/g, '');
  if (!clean) {
    throw new Error('Invalid phone number provided for Baileys delivery');
  }
  const jid = `${clean}@s.whatsapp.net`;
  return await sock.sendMessage(jid, { text: String(text || '') });
}

/**
 * Safely restarts the Baileys socket for crash recovery
 */
async function restartBaileysSocket() {
  console.log('[Baileys] 🔄 Initiating automated supervisor restart of Baileys socket...');
  try {
    if (sock) {
      try {
        sock.end(new Error('Supervisor auto-restart'));
      } catch (e) {
        // ignore
      }
      sock = null;
    }
    connectionStatus = 'disconnected';
    isInitializing = false;
    currentQrCode = null;
    await initBaileys(true);
    return { success: true, message: 'Baileys socket reinitialized' };
  } catch (err) {
    console.error('[Baileys] Error during socket restart:', err.message);
    throw err;
  }
}

/**
 * Fetches all participating WhatsApp groups with metadata (JID, subject/name, participant count)
 */
async function getParticipatingGroups() {
  if (!sock || connectionStatus !== 'connected') {
    return {
      success: false,
      connected: false,
      message: 'WhatsApp Web is not currently connected. Please link your WhatsApp via QR code first.',
      groups: [],
    };
  }

  try {
    const groupsData = await sock.groupFetchAllParticipating();
    const groupsList = Object.values(groupsData).map((g) => ({
      jid: g.id,
      name: g.subject || 'Unnamed Group',
      creation: g.creation,
      memberCount: Array.isArray(g.participants) ? g.participants.length : 0,
      desc: typeof g.desc === 'string' ? g.desc : '',
    }));

    // Sort alphabetically by group name
    groupsList.sort((a, b) => a.name.localeCompare(b.name));

    return {
      success: true,
      connected: true,
      count: groupsList.length,
      groups: groupsList,
    };
  } catch (err) {
    console.error('[Baileys] Error fetching participating groups:', err.message);
    return {
      success: false,
      connected: true,
      error: err.message,
      groups: [],
    };
  }
}

module.exports = {
  initBaileys,
  getStatus,
  logout,
  sendBaileysMessage,
  restartBaileysSocket,
  getParticipatingGroups,
};
