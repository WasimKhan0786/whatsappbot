const fs = require('fs');
const path = require('path');
const axios = require('axios');
const mongoose = require('mongoose');
const ApiKeyMeta = require('../models/ApiKeyMeta');

const envPath = path.resolve(__dirname, '../../.env');

const KEY_CATALOG = [
  // AI Models
  { envKey: 'GEMINI_API_KEY', name: 'Google Gemini (Primary)', category: 'AI Models', probe: 'gemini', isPool: false },
  { envKey: 'GEMINI_KEYS', name: 'Google Gemini Pool', category: 'AI Models', probe: 'gemini', isPool: true },
  { envKey: 'GROQ_API_KEY', name: 'Groq Llama (Primary)', category: 'AI Models', probe: 'groq', isPool: false },
  { envKey: 'GROQ_KEYS', name: 'Groq Llama Pool', category: 'AI Models', probe: 'groq', isPool: true },
  { envKey: 'HUGGINGFACE_API_KEY', name: 'Hugging Face Inference', category: 'AI Models', probe: 'huggingface', isPool: false },
  { envKey: 'CLOUDFLARE_API_TOKEN', name: 'Cloudflare Workers AI', category: 'AI Models', probe: 'cloudflare_ai', isPool: false },

  // Memory & Database
  { envKey: 'MONGODB_URI', name: 'MongoDB Atlas', category: 'Storage & DB', probe: 'mongodb', isPool: false },
  { envKey: 'PINECONE_API_KEY', name: 'Pinecone Vector Memory', category: 'Storage & DB', probe: 'pinecone', isPool: false },
  { envKey: 'CLOUDFLARE_R2_ACCESS_KEY_ID', name: 'Cloudflare R2 Storage', category: 'Storage & DB', probe: 'none', isPool: false },

  // Search & Live Data
  { envKey: 'SERPER_API_KEY', name: 'Serper Google Search', category: 'Search & Data', probe: 'serper', isPool: false },
  { envKey: 'TAVILY_API_KEY', name: 'Tavily AI Search', category: 'Search & Data', probe: 'tavily', isPool: false },
  { envKey: 'GOOGLE_SEARCH_API_KEY', name: 'Google Custom Search', category: 'Search & Data', probe: 'google_search', isPool: false },
  { envKey: 'WORLD_NEWS_API_KEY', name: 'World News API', category: 'Search & Data', probe: 'world_news', isPool: false },
  { envKey: 'NASA_API_KEY', name: 'NASA Space API', category: 'Search & Data', probe: 'nasa', isPool: false },
  { envKey: 'OPENWEATHER_API_KEY', name: 'OpenWeatherMap', category: 'Search & Data', probe: 'openweather', isPool: false },
  { envKey: 'FMP_API_KEY', name: 'Financial Modeling Prep', category: 'Search & Data', probe: 'fmp', isPool: false },
  { envKey: 'SPOONACULAR_API_KEY', name: 'Spoonacular Recipes', category: 'Search & Data', probe: 'spoonacular', isPool: false },
  { envKey: 'VIRUSTOTAL_API_KEY', name: 'VirusTotal URL Scanner', category: 'Search & Data', probe: 'virustotal', isPool: false },

  // Voice, Media & Music
  { envKey: 'DEEPGRAM_API_KEY', name: 'Deepgram STT (Voice→Text)', category: 'Voice & Media', probe: 'deepgram', isPool: false },
  { envKey: 'MURF_API_KEY', name: 'Murf AI TTS (Text→Voice)', category: 'Voice & Media', probe: 'murf', isPool: false },
  { envKey: 'ELEVENLABS_API_KEY', name: 'ElevenLabs TTS', category: 'Voice & Media', probe: 'elevenlabs', isPool: false },
  { envKey: 'REMOVE_BG_API_KEY', name: 'Remove.bg Image Tool', category: 'Voice & Media', probe: 'remove_bg', isPool: false },
  { envKey: 'POLLINATIONS_API_KEY', name: 'Pollinations AI Image Gen', category: 'Voice & Media', probe: 'pollinations', isPool: false },
  { envKey: 'SPOTIFY_CLIENT_ID', name: 'Spotify Music API', category: 'Voice & Media', probe: 'spotify', isPool: false },

  // WhatsApp Cloud / Twilio
  { envKey: 'WHATSAPP_TOKEN', name: 'Meta WhatsApp Cloud Token', category: 'WhatsApp', probe: 'none', isPool: false },
  { envKey: 'TWILIO_AUTH_TOKEN', name: 'Twilio Auth Token', category: 'WhatsApp', probe: 'none', isPool: false },
];

function maskKey(val) {
  if (!val || typeof val !== 'string') return 'Not Configured';
  const clean = val.trim();
  if (!clean || clean.startsWith('mock_') || clean.startsWith('YOUR_') || clean.includes('your_')) {
    return 'Mock / Placeholder';
  }
  if (clean.startsWith('mongodb')) {
    return clean.replace(/:\/\/[^@]+@/, '://***:***@').slice(0, 46) + (clean.length > 46 ? '...' : '');
  }
  if (clean.length <= 8) return '••••••••';
  return `${clean.slice(0, 6)}••••••••${clean.slice(-4)}`;
}

function isPlaceholderValue(val) {
  if (!val || typeof val !== 'string') return true;
  const clean = val.trim();
  return !clean || clean.startsWith('mock_') || clean.startsWith('YOUR_') || clean.includes('your_');
}

function updateEnvFileSafe(updates) {
  let existing = '';
  if (fs.existsSync(envPath)) {
    existing = fs.readFileSync(envPath, 'utf8');
  }
  const eol = existing.includes('\r\n') ? '\r\n' : '\n';
  const lines = existing ? existing.split(/\r?\n/) : [];
  const handled = new Set();
  const out = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      out.push(line);
      continue;
    }
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      if (Object.prototype.hasOwnProperty.call(updates, k)) {
        out.push(`${k}=${updates[k]}`);
        handled.add(k);
      } else {
        out.push(line);
      }
    } else {
      out.push(line);
    }
  }

  for (const [k, v] of Object.entries(updates)) {
    if (!handled.has(k)) {
      out.push(`${k}=${v}`);
    }
  }

  fs.writeFileSync(envPath, out.join(eol), 'utf8');
}

function getPoolArray(envKey) {
  const raw = process.env[envKey] || '';
  if (!raw.trim()) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function classifyHttpStatus(httpStatus) {
  if (httpStatus >= 200 && httpStatus < 300) return 'VALID';
  if (httpStatus === 429) return 'QUOTA_LIMIT';
  if (httpStatus === 401 || httpStatus === 403 || httpStatus === 402) return 'INVALID';
  return 'NETWORK_ERR';
}

function computeExpiryState(expiryDate) {
  if (!expiryDate) return { state: 'NO_EXPIRY', daysLeft: null };
  const d = new Date(expiryDate);
  if (Number.isNaN(d.getTime())) return { state: 'NO_EXPIRY', daysLeft: null };
  const diffDays = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { state: 'EXPIRED', daysLeft: diffDays };
  if (diffDays <= 14) return { state: 'EXPIRING_SOON', daysLeft: diffDays };
  return { state: 'OK', daysLeft: diffDays };
}

async function runLiveProbe(probeType, secretVal) {
  const start = Date.now();
  const timeout = 9000;

  if (probeType === 'mongodb') {
    const ok = mongoose.connection.readyState === 1;
    return {
      status: ok ? 'VALID' : 'NETWORK_ERR',
      httpCode: ok ? 200 : 503,
      latencyMs: Date.now() - start,
      message: ok ? `Connected (${mongoose.connection.name || 'db'})` : 'Disconnected',
    };
  }

  if (isPlaceholderValue(secretVal)) {
    return { status: 'INACTIVE', httpCode: null, latencyMs: 0, message: 'Placeholder or empty key' };
  }

  try {
    let resp;
    switch (probeType) {
      case 'gemini':
        resp = await axios.get(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(secretVal)}`, { timeout, validateStatus: () => true });
        break;
      case 'groq':
        resp = await axios.get('https://api.groq.com/openai/v1/models', { headers: { Authorization: `Bearer ${secretVal}` }, timeout, validateStatus: () => true });
        break;
      case 'huggingface':
        resp = await axios.get('https://huggingface.co/api/whoami-v2', { headers: { Authorization: `Bearer ${secretVal}` }, timeout, validateStatus: () => true });
        break;
      case 'cloudflare_ai':
        resp = await axios.get(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/models/search?per_page=1`, { headers: { Authorization: `Bearer ${secretVal}` }, timeout, validateStatus: () => true });
        break;
      case 'pinecone':
        resp = await axios.get('https://api.pinecone.io/indexes', { headers: { 'Api-Key': secretVal }, timeout, validateStatus: () => true });
        break;
      case 'serper':
        resp = await axios.post('https://google.serper.dev/search', { q: 'ping', num: 1 }, { headers: { 'X-API-KEY': secretVal, 'Content-Type': 'application/json' }, timeout, validateStatus: () => true });
        break;
      case 'tavily':
        resp = await axios.post('https://api.tavily.com/search', { api_key: secretVal, query: 'ping', max_results: 1 }, { timeout, validateStatus: () => true });
        break;
      case 'google_search':
        resp = await axios.get(`https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(secretVal)}&cx=${encodeURIComponent(process.env.GOOGLE_SEARCH_CX || '')}&q=test&num=1`, { timeout, validateStatus: () => true });
        break;
      case 'world_news':
        resp = await axios.get(`https://api.worldnewsapi.com/search-news?api-key=${encodeURIComponent(secretVal)}&text=india&number=1`, { timeout, validateStatus: () => true });
        break;
      case 'nasa':
        resp = await axios.get(`https://api.nasa.gov/planetary/apod?api_key=${encodeURIComponent(secretVal)}`, { timeout, validateStatus: () => true });
        break;
      case 'openweather':
        resp = await axios.get(`https://api.openweathermap.org/data/2.5/weather?q=Delhi&appid=${encodeURIComponent(secretVal)}`, { timeout, validateStatus: () => true });
        break;
      case 'fmp':
        resp = await axios.get(`https://financialmodelingprep.com/stable/quote?symbol=AAPL&apikey=${encodeURIComponent(secretVal)}`, { timeout, validateStatus: () => true });
        break;
      case 'spoonacular':
        resp = await axios.get(`https://api.spoonacular.com/recipes/complexSearch?query=paneer&number=1&apiKey=${encodeURIComponent(secretVal)}`, { timeout, validateStatus: () => true });
        break;
      case 'virustotal':
        resp = await axios.get('https://www.virustotal.com/api/v3/domains/google.com', { headers: { 'x-apikey': secretVal }, timeout, validateStatus: () => true });
        break;
      case 'deepgram':
        resp = await axios.get('https://api.deepgram.com/v1/projects', { headers: { Authorization: `Token ${secretVal}` }, timeout, validateStatus: () => true });
        break;
      case 'murf':
        resp = await axios.get('https://api.murf.ai/v1/speech/voices', { headers: { 'api-key': secretVal }, timeout, validateStatus: () => true });
        break;
      case 'elevenlabs':
        resp = await axios.get('https://api.elevenlabs.io/v1/user', { headers: { 'xi-api-key': secretVal }, timeout, validateStatus: () => true });
        break;
      case 'remove_bg':
        resp = await axios.get('https://api.remove.bg/v1.0/account', { headers: { 'X-Api-Key': secretVal }, timeout, validateStatus: () => true });
        break;
      case 'pollinations':
        resp = await axios.get('https://gen.pollinations.ai/image/ping?width=64&height=64&model=flux&nologo=true', {
          headers: { Authorization: `Bearer ${secretVal}` },
          responseType: 'arraybuffer',
          timeout,
          validateStatus: () => true,
        });
        break;
      case 'spotify': {
        const creds = Buffer.from(`${secretVal}:${process.env.SPOTIFY_CLIENT_SECRET || ''}`).toString('base64');
        resp = await axios.post('https://accounts.spotify.com/api/token', 'grant_type=client_credentials', {
          headers: { Authorization: `Basic ${creds}`, 'Content-Type': 'application/x-www-form-urlencoded' },
          timeout,
          validateStatus: () => true,
        });
        break;
      }
      default:
        return { status: 'UNCHECKED', httpCode: null, latencyMs: 0, message: 'Manual verification only' };
    }

    const status = classifyHttpStatus(resp.status);
    return {
      status,
      httpCode: resp.status,
      latencyMs: Date.now() - start,
      message: status === 'VALID' ? 'Verified live' : status === 'QUOTA_LIMIT' ? 'Quota / Rate limit reached' : `HTTP ${resp.status}`,
    };
  } catch (err) {
    return {
      status: 'NETWORK_ERR',
      httpCode: null,
      latencyMs: Date.now() - start,
      message: err.code === 'ECONNABORTED' ? 'Request timeout' : (err.message || 'Network error').slice(0, 80),
    };
  }
}

function buildKeyEntry({ def, keyId, poolIndex, rawVal, meta }) {
  const configured = !isPlaceholderValue(rawVal);
  const expiryInfo = computeExpiryState(meta?.expiryDate || null);
  const isActive = meta ? meta.isActive : configured;
  const effectiveStatus = !configured
    ? 'INACTIVE'
    : expiryInfo.state === 'EXPIRED'
      ? 'INVALID'
      : meta?.lastStatus || 'UNCHECKED';

  return {
    keyId,
    envKey: def.envKey,
    poolIndex,
    isPoolItem: def.isPool,
    name: poolIndex !== null ? `${def.name} #${poolIndex + 1}` : def.name,
    category: def.category,
    canProbe: def.probe !== 'none',
    configured,
    maskedKey: maskKey(rawVal),
    isActive: configured && isActive,
    label: meta?.label || '',
    expiryDate: meta?.expiryDate || null,
    expiryState: expiryInfo.state,
    daysUntilExpiry: expiryInfo.daysLeft,
    lastStatus: effectiveStatus,
    lastHttpCode: meta?.lastHttpCode || null,
    lastLatencyMs: meta?.lastLatencyMs || null,
    lastMessage: meta?.lastMessage || (configured ? 'Ready to verify' : 'Not configured'),
    lastCheckedAt: meta?.lastCheckedAt || null,
  };
}

function buildAllEntries(metaMap) {
  const items = [];
  for (const def of KEY_CATALOG) {
    if (def.isPool) {
      const pool = getPoolArray(def.envKey);
      pool.forEach((rawVal, idx) => {
        const keyId = `${def.envKey}:${idx}`;
        items.push(buildKeyEntry({ def, keyId, poolIndex: idx, rawVal, meta: metaMap.get(keyId) }));
      });
    } else {
      const rawVal = process.env[def.envKey] || '';
      const keyId = def.envKey;
      items.push(buildKeyEntry({ def, keyId, poolIndex: null, rawVal, meta: metaMap.get(keyId) }));
    }
  }
  return items;
}

/**
 * GET /api/keys
 */
const listApiKeys = async (req, res) => {
  try {
    const metas = await ApiKeyMeta.find().lean().catch(() => []);
    const metaMap = new Map(metas.map((m) => [m.keyId, m]));
    const items = buildAllEntries(metaMap);

    const summary = {
      total: items.length,
      configured: items.filter((i) => i.configured).length,
      active: items.filter((i) => i.isActive).length,
      inactive: items.filter((i) => !i.isActive).length,
      valid: items.filter((i) => i.lastStatus === 'VALID').length,
      invalid: items.filter((i) => i.lastStatus === 'INVALID').length,
      quotaLimited: items.filter((i) => i.lastStatus === 'QUOTA_LIMIT').length,
      expiringSoon: items.filter((i) => i.expiryState === 'EXPIRING_SOON').length,
      expired: items.filter((i) => i.expiryState === 'EXPIRED').length,
    };

    res.json({
      success: true,
      data: {
        summary,
        keys: items,
        catalogOptions: KEY_CATALOG.map((c) => ({
          envKey: c.envKey,
          name: c.name,
          category: c.category,
          isPool: c.isPool,
        })),
      },
    });
  } catch (err) {
    console.error('Error in listApiKeys:', err.message);
    res.status(500).json({ success: false, error: 'Failed to load API key registry' });
  }
};

/**
 * POST /api/keys/check
 * Body: { keyId } OR { checkAll: true }
 */
const checkApiKeys = async (req, res) => {
  try {
    const { keyId, checkAll } = req.body || {};
    const targets = [];

    for (const def of KEY_CATALOG) {
      if (def.isPool) {
        const pool = getPoolArray(def.envKey);
        pool.forEach((rawVal, idx) => {
          const id = `${def.envKey}:${idx}`;
          if (checkAll || id === keyId) {
            targets.push({ def, keyId: id, poolIndex: idx, rawVal });
          }
        });
      } else {
        const id = def.envKey;
        const rawVal = process.env[def.envKey] || '';
        if (checkAll || id === keyId) {
          targets.push({ def, keyId: id, poolIndex: null, rawVal });
        }
      }
    }

    if (targets.length === 0) {
      return res.status(404).json({ success: false, error: 'API key target not found.' });
    }

    const probeResults = await Promise.all(
      targets.map(async (t) => {
        if (t.def.probe === 'none' || isPlaceholderValue(t.rawVal)) {
          return { ...t, result: { status: isPlaceholderValue(t.rawVal) ? 'INACTIVE' : 'UNCHECKED', httpCode: null, latencyMs: 0, message: isPlaceholderValue(t.rawVal) ? 'Not configured' : 'Manual only' } };
        }
        const result = await runLiveProbe(t.def.probe, t.rawVal);
        return { ...t, result };
      })
    );

    const now = new Date();
    await Promise.all(
      probeResults.map(({ def, keyId: id, poolIndex, result }) =>
        ApiKeyMeta.findOneAndUpdate(
          { keyId: id },
          {
            $set: {
              envKey: def.envKey,
              poolIndex,
              lastStatus: result.status,
              lastHttpCode: result.httpCode,
              lastLatencyMs: result.latencyMs,
              lastMessage: result.message,
              lastCheckedAt: now,
            },
          },
          { upsert: true, new: true }
        ).catch(() => null)
      )
    );

    res.json({
      success: true,
      checkedCount: probeResults.length,
      results: probeResults.map((p) => ({
        keyId: p.keyId,
        status: p.result.status,
        httpCode: p.result.httpCode,
        latencyMs: p.result.latencyMs,
        message: p.result.message,
      })),
    });
  } catch (err) {
    console.error('Error in checkApiKeys:', err.message);
    res.status(500).json({ success: false, error: 'Live API check failed' });
  }
};

/**
 * POST /api/keys
 * Add or update an API key, persist to .env, hot-reload process.env, and optionally verify live
 */
const upsertApiKey = async (req, res) => {
  try {
    const { envKey, value, label, expiryDate, appendToPool, activate = true, verifyLive = true } = req.body || {};
    const def = KEY_CATALOG.find((c) => c.envKey === envKey);
    if (!def) {
      return res.status(400).json({ success: false, error: 'Unsupported API key identifier.' });
    }
    const cleanVal = typeof value === 'string' ? value.trim() : '';
    if (!cleanVal) {
      return res.status(400).json({ success: false, error: 'API key value is required.' });
    }

    let keyId = envKey;
    let poolIndex = null;

    if (def.isPool && appendToPool !== false) {
      const pool = getPoolArray(envKey);
      if (!pool.includes(cleanVal)) {
        pool.push(cleanVal);
      }
      poolIndex = pool.indexOf(cleanVal);
      keyId = `${envKey}:${poolIndex}`;
      const joined = pool.join(',');
      process.env[envKey] = joined;
      updateEnvFileSafe({ [envKey]: joined });
    } else {
      process.env[envKey] = cleanVal;
      updateEnvFileSafe({ [envKey]: cleanVal });
    }

    let probeResult = { status: 'UNCHECKED', httpCode: null, latencyMs: null, message: 'Saved without live probe' };
    if (verifyLive && def.probe !== 'none') {
      probeResult = await runLiveProbe(def.probe, cleanVal);
    }

    const metaUpdate = {
      envKey,
      poolIndex,
      isActive: Boolean(activate),
      lastStatus: probeResult.status,
      lastHttpCode: probeResult.httpCode,
      lastLatencyMs: probeResult.latencyMs,
      lastMessage: probeResult.message,
      lastCheckedAt: verifyLive ? new Date() : null,
    };
    if (typeof label === 'string') metaUpdate.label = label.trim();
    if (expiryDate !== undefined) metaUpdate.expiryDate = expiryDate ? new Date(expiryDate) : null;

    await ApiKeyMeta.findOneAndUpdate({ keyId }, { $set: metaUpdate }, { upsert: true, new: true });

    res.json({
      success: true,
      message: verifyLive
        ? `${def.name} saved & checked: ${probeResult.status}`
        : `${def.name} saved and hot-reloaded!`,
      data: {
        keyId,
        envKey,
        poolIndex,
        maskedKey: maskKey(cleanVal),
        probe: probeResult,
      },
    });
  } catch (err) {
    console.error('Error in upsertApiKey:', err.message);
    res.status(500).json({ success: false, error: 'Failed to save API key' });
  }
};

/**
 * PATCH /api/keys/meta
 * Toggle active/inactive flag, update label or expiryDate
 */
const updateApiKeyMeta = async (req, res) => {
  try {
    const { keyId, envKey, poolIndex = null, isActive, label, expiryDate } = req.body || {};
    if (!keyId || !envKey) {
      return res.status(400).json({ success: false, error: 'keyId and envKey are required.' });
    }
    const $set = { envKey, poolIndex };
    if (typeof isActive === 'boolean') $set.isActive = isActive;
    if (typeof label === 'string') $set.label = label.trim();
    if (expiryDate !== undefined) $set.expiryDate = expiryDate ? new Date(expiryDate) : null;

    const updated = await ApiKeyMeta.findOneAndUpdate({ keyId }, { $set }, { upsert: true, new: true }).lean();
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('Error in updateApiKeyMeta:', err.message);
    res.status(500).json({ success: false, error: 'Failed to update key metadata' });
  }
};

/**
 * DELETE /api/keys/pool
 * Body: { envKey, poolIndex }
 */
const removePoolKey = async (req, res) => {
  try {
    const { envKey, poolIndex } = req.body || {};
    const def = KEY_CATALOG.find((c) => c.envKey === envKey && c.isPool);
    if (!def) {
      return res.status(400).json({ success: false, error: 'Only pool keys can be removed here.' });
    }
    const idx = Number(poolIndex);
    const pool = getPoolArray(envKey);
    if (Number.isNaN(idx) || idx < 0 || idx >= pool.length) {
      return res.status(404).json({ success: false, error: 'Pool key index not found.' });
    }
    pool.splice(idx, 1);
    const joined = pool.join(',');
    process.env[envKey] = joined;
    updateEnvFileSafe({ [envKey]: joined });

    // Clear stale pool metadata for this envKey so indices stay consistent
    await ApiKeyMeta.deleteMany({ envKey }).catch(() => null);

    res.json({
      success: true,
      message: `Removed key #${idx + 1} from ${envKey}. Remaining: ${pool.length}`,
      remaining: pool.length,
    });
  } catch (err) {
    console.error('Error in removePoolKey:', err.message);
    res.status(500).json({ success: false, error: 'Failed to remove pool key' });
  }
};

module.exports = {
  listApiKeys,
  checkApiKeys,
  upsertApiKey,
  updateApiKeyMeta,
  removePoolKey,
};
