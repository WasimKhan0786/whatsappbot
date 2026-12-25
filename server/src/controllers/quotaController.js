const MessageLog = require('../models/MessageLog');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// Cache live check for 2 minutes to conserve quota
let cachedHealth = {
  lastChecked: 0,
  isHealthy: true,
  latencyMs: 350,
  activeModel: 'gemini-flash-lite-latest',
};

function getGeminiPoolKeys() {
  const keys = [];
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() && process.env.GEMINI_API_KEY !== 'YOUR_GEMINI_API_KEY') {
    keys.push(process.env.GEMINI_API_KEY.trim());
  }
  if (process.env.GEMINI_KEYS) {
    const pool = process.env.GEMINI_KEYS.split(',')
      .map((s) => s.trim())
      .filter((s) => s && !keys.includes(s));
    keys.push(...pool);
  }
  return keys;
}

/**
 * Estimate tokens from character length (~4 chars per token for Hinglish/English mix)
 */
function estimateTokens(text) {
  if (!text || typeof text !== 'string') return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

/**
 * GET /api/quota
 * Returns real-time Google Gemini API quota metrics, token telemetry, daily usage, and 7-day trend
 */
const getGeminiQuota = async (req, res) => {
  try {
    const poolKeys = getGeminiPoolKeys();
    const activePoolCount = poolKeys.length;
    const apiKey = poolKeys[0] || '';
    const hasKey = activePoolCount > 0;

    // Google Gemini Free Tier limits per key (Flash models)
    const PER_KEY_DAILY_REQUEST_LIMIT = 1500;
    const PER_KEY_DAILY_TOKEN_LIMIT = 1_000_000; // 1M tokens/day baseline budget per key
    const PER_KEY_RPM_LIMIT = 15;
    const PER_KEY_TPM_LIMIT = 250_000;

    const effectiveKeyCount = Math.max(1, activePoolCount);
    const DAILY_LIMIT = PER_KEY_DAILY_REQUEST_LIMIT * effectiveKeyCount;
    const DAILY_TOKEN_LIMIT = PER_KEY_DAILY_TOKEN_LIMIT * effectiveKeyCount;
    const RPM_LIMIT = PER_KEY_RPM_LIMIT * effectiveKeyCount;
    const TPM_LIMIT = PER_KEY_TPM_LIMIT * effectiveKeyCount;

    // Calculate today's UTC start (Google quotas reset at 00:00 UTC)
    const now = new Date();
    const todayUTCStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0));
    const sevenDaysAgo = new Date(todayUTCStart.getTime() - 6 * 24 * 60 * 60 * 1000);

    // Calculate time until next UTC midnight reset
    const nextMidnightUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
    const diffMs = Math.max(0, nextMidnightUTC - now);
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    // Fetch today's processed logs for accurate request + token estimation
    const [todayLogs, totalAllTime, ignoredToday, recentLogs] = await Promise.all([
      MessageLog.find({
        status: 'PROCESSED',
        createdAt: { $gte: todayUTCStart },
      })
        .select('messageText replyText createdAt')
        .lean(),
      MessageLog.countDocuments({ status: 'PROCESSED' }),
      MessageLog.countDocuments({
        status: 'IGNORED_PHONE_MISMATCH',
        createdAt: { $gte: todayUTCStart },
      }),
      MessageLog.find({
        status: 'PROCESSED',
        createdAt: { $gte: sevenDaysAgo },
      })
        .select('messageText replyText createdAt')
        .lean(),
    ]);

    const usedToday = todayLogs.length;

    // Estimate input + output + system prompt overhead (~220 tokens per turn) tokens
    const PROMPT_OVERHEAD_TOKENS = 220;
    let inputTokensToday = 0;
    let outputTokensToday = 0;
    for (const log of todayLogs) {
      inputTokensToday += estimateTokens(log.messageText) + PROMPT_OVERHEAD_TOKENS;
      outputTokensToday += estimateTokens(log.replyText);
    }
    const tokensUsedToday = inputTokensToday + outputTokensToday;
    const tokensRemainingToday = Math.max(0, DAILY_TOKEN_LIMIT - tokensUsedToday);
    const tokenPercentUsed = Number(((tokensUsedToday / DAILY_TOKEN_LIMIT) * 100).toFixed(2));
    const tokenPercentRemaining = Number(((tokensRemainingToday / DAILY_TOKEN_LIMIT) * 100).toFixed(2));

    // 7-day trend buckets (UTC dates)
    const trendMap = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(todayUTCStart.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      trendMap.set(key, {
        date: key,
        label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }),
        requests: 0,
        tokens: 0,
      });
    }
    for (const log of recentLogs) {
      const key = new Date(log.createdAt).toISOString().slice(0, 10);
      const bucket = trendMap.get(key);
      if (bucket) {
        bucket.requests += 1;
        bucket.tokens += estimateTokens(log.messageText) + estimateTokens(log.replyText) + PROMPT_OVERHEAD_TOKENS;
      }
    }
    const dailyTrend = Array.from(trendMap.values());

    const remainingToday = Math.max(0, DAILY_LIMIT - usedToday);
    const percentRemaining = Number(((remainingToday / DAILY_LIMIT) * 100).toFixed(1));
    const percentUsed = Number(((usedToday / DAILY_LIMIT) * 100).toFixed(1));

    // Status level based on tighter of request or token remaining %
    const minRemainingPct = Math.min(percentRemaining, tokenPercentRemaining);
    let healthTier = 'healthy';
    if (minRemainingPct < 10 || remainingToday < 50) {
      healthTier = 'critical';
    } else if (minRemainingPct < 25 || remainingToday < 300) {
      healthTier = 'warning';
    }

    // Optional quick ping if cache expired (older than 2 minutes)
    const nowTime = Date.now();
    if (hasKey && nowTime - cachedHealth.lastChecked > 120000) {
      try {
        const startPing = Date.now();
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-flash-lite-latest' });
        await model.generateContent('ping');
        cachedHealth = {
          lastChecked: nowTime,
          isHealthy: true,
          latencyMs: Date.now() - startPing,
          activeModel: 'gemini-flash-lite-latest',
        };
      } catch (err) {
        cachedHealth = {
          lastChecked: nowTime,
          isHealthy: false,
          latencyMs: null,
          activeModel: 'gemini-flash-latest (failover)',
        };
      }
    }

    res.json({
      success: true,
      data: {
        hasKey,
        activePoolCount,
        perKeyDailyLimit: PER_KEY_DAILY_REQUEST_LIMIT,
        perKeyTokenLimit: PER_KEY_DAILY_TOKEN_LIMIT,
        dailyLimit: DAILY_LIMIT,
        usedToday,
        remainingToday,
        percentRemaining,
        percentUsed,
        rpmLimit: RPM_LIMIT,
        tpmLimit: TPM_LIMIT,
        tokens: {
          limit: DAILY_TOKEN_LIMIT,
          used: tokensUsedToday,
          input: inputTokensToday,
          output: outputTokensToday,
          remaining: tokensRemainingToday,
          percentUsed: tokenPercentUsed,
          percentRemaining: tokenPercentRemaining,
          avgPerRequest: usedToday > 0 ? Math.round(tokensUsedToday / usedToday) : 0,
        },
        dailyTrend,
        resetIn: `${diffHours}h ${diffMinutes}m`,
        healthTier,
        isHealthy: cachedHealth.isHealthy,
        latencyMs: cachedHealth.latencyMs,
        activeModel: cachedHealth.activeModel,
        failoverModels: [
          'gemini-flash-lite-latest',
          'gemini-flash-latest',
          'gemini-3.1-flash-lite',
          'gemini-3.5-flash-lite',
          'gemini-3.5-flash',
          'gemini-3.7-flash',
          'gemini-3.8-flash',
        ],
        stats: {
          totalAllTime,
          ignoredToday,
        },
      },
    });
  } catch (error) {
    console.error('Error in getGeminiQuota:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch quota metrics',
    });
  }
};

module.exports = {
  getGeminiQuota,
};
