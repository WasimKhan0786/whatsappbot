/**
 * Production-Ready Timing, Typing Simulation, Operating Schedule,
 * Holiday Override & Race-Condition Guard Service.
 */

// In-memory sequence tracker per sender to prevent race conditions during delay windows
const activeSequenceTokens = new Map();

function nextSequenceToken(senderKey) {
  const next = (activeSequenceTokens.get(senderKey) || 0) + 1;
  activeSequenceTokens.set(senderKey, next);
  return next;
}

function isLatestSequenceToken(senderKey, token) {
  return activeSequenceTokens.get(senderKey) === token;
}

function getLocalDateParts(date = new Date(), timeZone = 'Asia/Kolkata') {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  });
  const parts = formatter.formatToParts(date);
  const map = {};
  for (const p of parts) map[p.type] = p.value;

  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const year = map.year || '2026';
  const month = map.month || '01';
  const day = map.day || '01';
  const hour = map.hour || '00';
  const minute = map.minute || '00';

  return {
    fullDate: `${year}-${month}-${day}`,
    monthDay: `${month}-${day}`,
    hhmm: `${hour}:${minute}`,
    dayOfWeek: weekdayMap[map.weekday] ?? date.getDay(),
    timeZone,
  };
}

function isTimeWithinWindow(hhmm, startTime, endTime) {
  if (!startTime || !endTime) return true;
  if (startTime <= endTime) {
    return hhmm >= startTime && hhmm <= endTime;
  }
  // Overnight window (e.g. 22:00 to 07:00)
  return hhmm >= startTime || hhmm <= endTime;
}

/**
 * Step 1 (Strictest Precedence): Evaluates Holiday & Special Event Override rules.
 * Overrides ALWAYS take precedence over weekly operating schedules.
 */
function evaluateHolidayOverride(timingConfig = {}, date = new Date()) {
  const tz = timingConfig?.schedule?.timezone || process.env.TIMEZONE || 'Asia/Kolkata';
  const parts = getLocalDateParts(date, tz);
  const overrides = Array.isArray(timingConfig?.holidayOverrides) ? timingConfig.holidayOverrides : [];

  const matched = overrides.find((item) => {
    if (!item || !item.date) return false;
    const itemDate = String(item.date).trim();
    if (itemDate === parts.fullDate) return true;
    if (item.isRecurringYearly && itemDate.slice(-5) === parts.monthDay) return true;
    return false;
  });

  if (!matched) {
    return { isOverride: false, mode: 'NONE', holiday: null, parts };
  }

  return {
    isOverride: true,
    mode: matched.mode || 'GREETING', // 'GREETING' | 'SILENT_HOLD' | 'NORMAL'
    message: (matched.message || '').trim() || `Thank you for reaching out! Today (${matched.name || 'Holiday'}) we are observing a holiday override. We will get back to you soon.`,
    holiday: matched,
    parts,
  };
}

/**
 * Step 2: Evaluates weekly operating window (Mon–Sun, startTime–endTime).
 */
function evaluateOperatingSchedule(timingConfig = {}, date = new Date()) {
  const sched = timingConfig?.schedule || {};
  const tz = sched.timezone || process.env.TIMEZONE || 'Asia/Kolkata';
  const parts = getLocalDateParts(date, tz);

  if (!sched.enabled) {
    return { isWithinWindow: true, action: 'PROCEED', parts };
  }

  const activeDays = Array.isArray(sched.activeDays) ? sched.activeDays : [0, 1, 2, 3, 4, 5, 6];
  const dayAllowed = activeDays.includes(parts.dayOfWeek);
  const timeAllowed = isTimeWithinWindow(parts.hhmm, sched.startTime || '09:00', sched.endTime || '21:00');

  if (dayAllowed && timeAllowed) {
    return { isWithinWindow: true, action: 'PROCEED', parts };
  }

  const offHoursAction = sched.offHoursAction === 'SILENT_QUEUE' ? 'SILENT_QUEUE' : 'OOO_REPLY';
  return {
    isWithinWindow: false,
    action: offHoursAction,
    message:
      (sched.offHoursMessage || '').trim() ||
      `Thanks for messaging! We are currently outside operating hours (${sched.startTime || '09:00'}–${sched.endTime || '21:00'} ${tz}). Your message is queued and we will respond during business hours.`,
    parts,
  };
}

/**
 * Classifies incoming message complexity into 3s (SHORT_ACK), 5s (STANDARD), or 15s (COMPLEX).
 */
function classifyDelayTier(messageText = '', options = {}) {
  const text = String(messageText || '').trim();
  const hasMedia = Boolean(options.hasMedia);

  if (hasMedia) return 'COMPLEX';

  const shortAckRegex = /^(?:(?:hi|hii+|hello|hey|ok|okay|k|kk|haan|ha|ji|yes|no|nahi|thanks|thank you|thx|shukriya|bye|gn|gm|salam|assalam|hmm+|bhai|bro|yaar|done|sure|cool|great)[\s,!.?😊👍🙏❤️]*)+$/i;
  if (text.length <= 24 && shortAckRegex.test(text)) {
    return 'SHORT_ACK';
  }

  const complexKeywords = /\b(explain|compare|analyze|analyse|report|detail|schedule|plan|calculate|code|debug|why|how does|price list|quote|difference|summary|database|research|multi|step by step|kyun|kaise|samjhao|batao detail)\b/i;
  const questionCount = (text.match(/\?/g) || []).length;
  if (text.length >= 120 || questionCount >= 2 || complexKeywords.test(text)) {
    return 'COMPLEX';
  }

  return 'STANDARD';
}

/**
 * Computes human-jittered delay duration and realistic 45–60 WPM typing pulse plan.
 */
function resolveResponseDelayPlan(messageText = '', replyText = '', timingConfig = {}, options = {}) {
  const tiers = timingConfig?.delayTiers || {};
  const typing = timingConfig?.typingSimulation || {};

  const tier = classifyDelayTier(messageText, options);
  const baseMsMap = {
    SHORT_ACK: Number(tiers.shortMs) || 3000,
    STANDARD: Number(tiers.standardMs) || 5000,
    COMPLEX: Number(tiers.complexMs) || 15000,
  };
  const baseDelayMs = baseMsMap[tier] || 5000;

  // Apply natural human jitter (±jitterPercent%, default ±12%)
  const jitterPct = Math.max(0, Math.min(30, Number(tiers.jitterPercent ?? 12)));
  const jitterFactor = 1 + ((Math.random() * 2 - 1) * jitterPct) / 100;
  const targetDelayMs = Math.max(1200, Math.round(baseDelayMs * jitterFactor));

  // Typing WPM simulation (45–60 WPM -> avg ~5 chars per word)
  const minWpm = Math.max(30, Number(typing.minWpm) || 45);
  const maxWpm = Math.max(minWpm, Number(typing.maxWpm) || 60);
  const chosenWpm = minWpm + Math.random() * (maxWpm - minWpm);
  const charsPerSecond = (chosenWpm * 5) / 60;
  const replyChars = String(replyText || '').length || 30;
  const wpmDurationMs = Math.round((replyChars / charsPerSecond) * 1000);

  // Use the selected delay timer balanced with WPM duration (capped gracefully for UX)
  const effectiveDurationMs = Math.max(targetDelayMs, Math.min(targetDelayMs + 3000, wpmDurationMs));

  // Build segmented typing pulses so 15s delays include natural pauses / state refreshes
  const pulseSegments = [];
  if (effectiveDurationMs >= 10000) {
    const firstComposing = Math.round(effectiveDurationMs * 0.42);
    const pauseMs = Math.min(1800, Math.round(effectiveDurationMs * 0.14));
    const secondComposing = Math.max(1500, effectiveDurationMs - firstComposing - pauseMs);
    pulseSegments.push({ state: 'composing', durationMs: firstComposing });
    pulseSegments.push({ state: 'paused', durationMs: pauseMs });
    pulseSegments.push({ state: 'composing', durationMs: secondComposing });
  } else {
    pulseSegments.push({ state: 'composing', durationMs: effectiveDurationMs });
  }

  return {
    tier,
    baseDelayMs,
    targetDelayMs,
    effectiveDurationMs,
    simulatedWpm: Math.round(chosenWpm),
    pulseSegments,
  };
}

/**
 * Safely executes typing indicator pulses via Baileys socket with race-condition & API error guards.
 * Returns { completed: boolean, abortedByNewerMessage: boolean }.
 */
async function executeTypingPresencePlan(sock, jid, plan, senderKey, seqToken) {
  if (!plan || !Array.isArray(plan.pulseSegments)) {
    return { completed: true, abortedByNewerMessage: false };
  }

  for (const seg of plan.pulseSegments) {
    if (senderKey && seqToken !== undefined && !isLatestSequenceToken(senderKey, seqToken)) {
      try {
        await sock?.sendPresenceUpdate?.('paused', jid);
      } catch (_) {}
      return { completed: false, abortedByNewerMessage: true };
    }

    try {
      await sock?.sendPresenceUpdate?.(seg.state, jid);
    } catch (err) {
      // Fallback guardrail: typing signal failure must never break message delivery
      console.warn(`[TimingEngine] Presence update (${seg.state}) skipped safely:`, err.message);
    }

    await new Promise((resolve) => setTimeout(resolve, seg.durationMs));
  }

  try {
    await sock?.sendPresenceUpdate?.('paused', jid);
  } catch (_) {}

  if (senderKey && seqToken !== undefined && !isLatestSequenceToken(senderKey, seqToken)) {
    return { completed: false, abortedByNewerMessage: true };
  }

  return { completed: true, abortedByNewerMessage: false };
}

module.exports = {
  nextSequenceToken,
  isLatestSequenceToken,
  getLocalDateParts,
  evaluateHolidayOverride,
  evaluateOperatingSchedule,
  classifyDelayTier,
  resolveResponseDelayPlan,
  executeTypingPresencePlan,
};
