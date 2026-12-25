const https = require('https');
const axios = require('axios');
const { generateGeminiReply } = require('./geminiService');
const { generateGroqReply, isGroqAvailable } = require('./groqService');

// Persistent HTTPS connection pool for reduced TLS handshake latency
const hfHttpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 10,
  keepAliveMsecs: 30000,
});

const HF_ROUTER_BASE = 'https://router.huggingface.co';
const HF_CHAT_URL = `${HF_ROUTER_BASE}/v1/chat/completions`;
const HF_INFERENCE_BASE = `${HF_ROUTER_BASE}/hf-inference/models`;

// Dynamic Model Registry mapped by task need
const HF_MODELS = {
  SENTIMENT: 'cardiffnlp/twitter-xlm-roberta-base-sentiment',
  INTENT: 'facebook/bart-large-mnli',
  SUMMARIZATION: 'facebook/bart-large-cnn',
  CHAT_LLAMA: 'meta-llama/Llama-3.1-8B-Instruct',
  CHAT_MISTRAL: 'mistralai/Mistral-7B-Instruct-v0.3',
};

const INTENT_CANDIDATE_LABELS = [
  'greeting',
  'question',
  'complaint',
  'request',
  'emotional_support',
  'casual_chat',
  'urgent',
];

// Rate limiting & circuit breaker state (per process)
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_CALLS = 20;
const callTimestamps = [];

const circuitBreaker = {
  openUntil: 0,
  lastError: null,
  lastStatusCode: null,
  consecutiveFailures: 0,
  totalCalls: 0,
  totalFallbacks: 0,
};

// In-memory conversation history fallback (used if DB history isn't passed/available)
const memorySessions = new Map();
const MAX_MEMORY_TURNS = 12;

function getHfToken() {
  const token = (process.env.HUGGINGFACE_API_KEY || '').trim();
  if (!token || token.includes('your_')) return '';
  return token;
}

function isHfAvailable() {
  if (!getHfToken()) return false;
  if (Date.now() < circuitBreaker.openUntil) return false;
  return true;
}

function consumeRateLimitSlot() {
  const now = Date.now();
  while (callTimestamps.length > 0 && now - callTimestamps[0] > RATE_LIMIT_WINDOW_MS) {
    callTimestamps.shift();
  }
  if (callTimestamps.length >= RATE_LIMIT_MAX_CALLS) {
    return false;
  }
  callTimestamps.push(now);
  return true;
}

function tripCircuitBreaker(statusCode, message) {
  circuitBreaker.consecutiveFailures += 1;
  circuitBreaker.lastStatusCode = statusCode || null;
  circuitBreaker.lastError = String(message || 'Unknown error').slice(0, 140);

  if (statusCode === 402) {
    // Credits exhausted — pause HF router for 15 minutes so replies never stall
    circuitBreaker.openUntil = Date.now() + 15 * 60 * 1000;
  } else if (statusCode === 401 || statusCode === 403) {
    // Auth error — pause for 10 minutes
    circuitBreaker.openUntil = Date.now() + 10 * 60 * 1000;
  } else if (statusCode === 429) {
    // Rate limited — short cooldown
    circuitBreaker.openUntil = Date.now() + 60 * 1000;
  } else if (circuitBreaker.consecutiveFailures >= 3) {
    circuitBreaker.openUntil = Date.now() + 2 * 60 * 1000;
  }
}

function recordSuccess() {
  circuitBreaker.consecutiveFailures = 0;
  circuitBreaker.lastError = null;
  circuitBreaker.lastStatusCode = 200;
  circuitBreaker.openUntil = 0;
}

/**
 * Dynamically selects the most suitable Hugging Face task & model for an incoming WhatsApp message
 * @param {string} text
 * @returns {{ task: 'SENTIMENT'|'INTENT'|'SUMMARIZATION'|'CHAT_LLAMA'|'CHAT_MISTRAL', model: string }}
 */
function selectDynamicModel(text) {
  const clean = (text || '').trim();
  const lower = clean.toLowerCase();

  if (/\b(summarize|summary|tldr|short me bata|brief me|saransh|short karo)\b/i.test(lower) || clean.length > 500) {
    return { task: 'SUMMARIZATION', model: HF_MODELS.SUMMARIZATION };
  }
  if (/\b(mood|sentiment|feeling|emotion|gussa|happy|sad|upset|naraz)\b/i.test(lower)) {
    return { task: 'SENTIMENT', model: HF_MODELS.SENTIMENT };
  }
  if (/\b(intent|classify|category|type of message)\b/i.test(lower)) {
    return { task: 'INTENT', model: HF_MODELS.INTENT };
  }
  if (/\b(explain|code|algorithm|write|draft|story|poem|compare|detailed)\b/i.test(lower) || clean.length > 160) {
    return { task: 'CHAT_MISTRAL', model: HF_MODELS.CHAT_MISTRAL };
  }
  return { task: 'CHAT_LLAMA', model: HF_MODELS.CHAT_LLAMA };
}

/**
 * Normalizes chat history (MongoDB Gemini format OR OpenAI format) into OpenAI messages
 */
function formatHistoryForHfChat(history = [], systemPrompt = '', userText = '') {
  const messages = [];
  if (systemPrompt && systemPrompt.trim()) {
    messages.push({ role: 'system', content: systemPrompt.trim() });
  }
  for (const item of history.slice(-MAX_MEMORY_TURNS)) {
    const role = item.role === 'model' || item.role === 'assistant' ? 'assistant' : 'user';
    const content = item.parts?.[0]?.text || item.content || item.text || '';
    if (content && String(content).trim()) {
      messages.push({ role, content: String(content).trim() });
    }
  }
  if (userText && userText.trim()) {
    messages.push({ role: 'user', content: userText.trim() });
  }
  return messages;
}

function appendInMemoryTurn(senderId, role, text) {
  if (!senderId || !text) return;
  const list = memorySessions.get(senderId) || [];
  list.push({ role, content: String(text).trim(), at: Date.now() });
  if (list.length > MAX_MEMORY_TURNS * 2) {
    list.splice(0, list.length - MAX_MEMORY_TURNS * 2);
  }
  memorySessions.set(senderId, list);
}

function getEffectiveHistory(senderId, providedHistory = []) {
  if (Array.isArray(providedHistory) && providedHistory.length > 0) {
    return providedHistory;
  }
  return memorySessions.get(senderId) || [];
}

/**
 * Axios request wrapper with persistent keep-alive agent + exponential backoff on 503 cold starts
 */
async function hfPostWithRetry(url, payload, { timeout = 14000, maxRetries = 2 } = {}) {
  const token = getHfToken();
  if (!token) throw Object.assign(new Error('HUGGINGFACE_API_KEY not configured'), { statusCode: 401 });

  let lastErr;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const resp = await axios.post(url, payload, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        httpsAgent: hfHttpsAgent,
        timeout,
      });
      recordSuccess();
      return resp.data;
    } catch (err) {
      lastErr = err;
      const status = err.response?.status;
      if (status === 503 && attempt < maxRetries) {
        const waitMs = Math.min(4000, 1200 * attempt);
        console.warn(`[HF AI] Model cold-start (503). Retrying in ${waitMs}ms...`);
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      if (status === 401 || status === 402 || status === 403 || status === 429) {
        tripCircuitBreaker(status, err.response?.data?.error || err.message);
        break;
      }
      tripCircuitBreaker(status || 500, err.message);
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }
  }
  throw lastErr;
}

/**
 * Lightweight fallback to Groq -> Gemini when HF inference is unavailable or rate-limited
 */
async function runFallbackReply({ task, text, systemPrompt, history }) {
  circuitBreaker.totalFallbacks += 1;
  let prompt = text;
  if (task === 'SUMMARIZATION') {
    prompt = `Summarize this message concisely in 2-3 clear bullet points (preserve Hinglish/English tone):\n\n${text}`;
  } else if (task === 'SENTIMENT') {
    prompt = `Classify the sentiment/mood of this message as one word (positive, neutral, negative) plus a 4-word Hinglish reason:\n\n${text}`;
  } else if (task === 'INTENT') {
    prompt = `Classify the intent of this message into one label from [${INTENT_CANDIDATE_LABELS.join(', ')}]:\n\n${text}`;
  }

  if (isGroqAvailable() && task !== 'CHAT_MISTRAL') {
    try {
      const groqReply = await generateGroqReply(prompt, systemPrompt || 'Be concise and helpful.', history);
      if (groqReply) return { text: groqReply, provider: 'GROQ_FALLBACK' };
    } catch (e) {
      console.warn('[HF AI] Groq fallback note:', e.message);
    }
  }

  const geminiReply = await generateGeminiReply(prompt, systemPrompt || 'Be concise and helpful.', history);
  return { text: geminiReply, provider: 'GEMINI_FALLBACK' };
}

/**
 * Main entry point for Hugging Face NLP/LLM inference with dynamic routing, rate limiting,
 * conversation history persistence, and automatic Groq/Gemini fallback.
 *
 * @param {object} options
 * @param {string} options.text - Incoming message text
 * @param {string} [options.sender='default'] - Sender phone/session key
 * @param {string} [options.task] - Optional forced task ('SENTIMENT'|'INTENT'|'SUMMARIZATION'|'CHAT_LLAMA'|'CHAT_MISTRAL')
 * @param {string} [options.systemPrompt=''] - Persona/system instructions
 * @param {Array} [options.chatHistory=[]] - Optional DB conversation history
 * @returns {Promise<{ success: boolean, task: string, model: string, provider: string, output: string, fallbackUsed: boolean, raw?: any }>}
 */
async function runHuggingFaceTask({ text, sender = 'default', task, systemPrompt = '', chatHistory = [] }) {
  const cleanText = (text || '').trim();
  if (!cleanText) {
    return { success: false, task: 'NONE', model: 'none', provider: 'NONE', output: '', fallbackUsed: false };
  }

  const selection = task && HF_MODELS[task] ? { task, model: HF_MODELS[task] } : selectDynamicModel(cleanText);
  const history = getEffectiveHistory(sender, chatHistory);

  // Store user turn in in-memory fallback history
  appendInMemoryTurn(sender, 'user', cleanText);

  circuitBreaker.totalCalls += 1;

  // Check availability + rate limit before hitting HF network
  if (!isHfAvailable() || !consumeRateLimitSlot()) {
    const reason = !getHfToken()
      ? 'missing_token'
      : Date.now() < circuitBreaker.openUntil
        ? `circuit_open_${circuitBreaker.lastStatusCode || 'err'}`
        : 'rate_limited';
    console.warn(`[HF AI] ↪️ Skipping HF (${reason}), routing ${selection.task} to fallback...`);
    const fb = await runFallbackReply({ task: selection.task, text: cleanText, systemPrompt, history });
    appendInMemoryTurn(sender, 'assistant', fb.text);
    return {
      success: true,
      task: selection.task,
      model: selection.model,
      provider: fb.provider,
      output: fb.text,
      fallbackUsed: true,
      reason,
    };
  }

  try {
    let output = '';
    let raw = null;

    if (selection.task === 'SENTIMENT') {
      raw = await hfPostWithRetry(`${HF_INFERENCE_BASE}/${selection.model}`, { inputs: cleanText }, { timeout: 9000, maxRetries: 1 });
      const top = Array.isArray(raw?.[0]) ? raw[0].sort((a, b) => b.score - a.score)[0] : null;
      output = top ? `${top.label} (${Math.round(top.score * 100)}%)` : 'neutral';
    } else if (selection.task === 'INTENT') {
      raw = await hfPostWithRetry(
        `${HF_INFERENCE_BASE}/${selection.model}`,
        { inputs: cleanText, parameters: { candidate_labels: INTENT_CANDIDATE_LABELS } },
        { timeout: 10000, maxRetries: 1 }
      );
      output = raw?.labels?.[0] ? `${raw.labels[0]} (${Math.round((raw.scores?.[0] || 0) * 100)}%)` : 'casual_chat';
    } else if (selection.task === 'SUMMARIZATION') {
      raw = await hfPostWithRetry(
        `${HF_INFERENCE_BASE}/${selection.model}`,
        { inputs: cleanText, parameters: { max_length: 130, min_length: 20 } },
        { timeout: 14000, maxRetries: 2 }
      );
      output = raw?.[0]?.summary_text || '';
    } else {
      // CHAT_LLAMA or CHAT_MISTRAL via Hugging Face OpenAI-compatible router
      const messages = formatHistoryForHfChat(history, systemPrompt, cleanText);
      raw = await hfPostWithRetry(
        HF_CHAT_URL,
        {
          model: selection.model,
          messages,
          max_tokens: 380,
          temperature: 0.7,
        },
        { timeout: 16000, maxRetries: 2 }
      );
      output = raw?.choices?.[0]?.message?.content?.trim() || '';
    }

    if (!output) {
      throw new Error('Empty response from Hugging Face model');
    }

    appendInMemoryTurn(sender, 'assistant', output);
    return {
      success: true,
      task: selection.task,
      model: selection.model,
      provider: 'HUGGINGFACE',
      output,
      fallbackUsed: false,
      raw,
    };
  } catch (err) {
    console.warn(`[HF AI] ⚠️ ${selection.task} failed (${err.response?.status || err.message}). Falling back...`);
    const fb = await runFallbackReply({ task: selection.task, text: cleanText, systemPrompt, history });
    appendInMemoryTurn(sender, 'assistant', fb.text);
    return {
      success: true,
      task: selection.task,
      model: selection.model,
      provider: fb.provider,
      output: fb.text,
      fallbackUsed: true,
      reason: String(err.response?.status || err.message).slice(0, 60),
    };
  }
}

function getHfHealthStatus() {
  const now = Date.now();
  return {
    configured: Boolean(getHfToken()),
    available: isHfAvailable(),
    circuitOpen: now < circuitBreaker.openUntil,
    cooldownRemainingSec: now < circuitBreaker.openUntil ? Math.ceil((circuitBreaker.openUntil - now) / 1000) : 0,
    lastStatusCode: circuitBreaker.lastStatusCode,
    lastError: circuitBreaker.lastError,
    totalCalls: circuitBreaker.totalCalls,
    totalFallbacks: circuitBreaker.totalFallbacks,
    rateLimitPerMinute: RATE_LIMIT_MAX_CALLS,
    inMemorySessionsCount: memorySessions.size,
    models: HF_MODELS,
  };
}

module.exports = {
  runHuggingFaceTask,
  selectDynamicModel,
  getHfHealthStatus,
  isHfAvailable,
  HF_MODELS,
};
