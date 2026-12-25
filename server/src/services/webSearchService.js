const axios = require('axios');

const TAVILY_API_URL = 'https://api.tavily.com/search';
const SERPER_API_URL = 'https://google.serper.dev/search';

/**
 * Searches the live web using Tavily AI Search and Serper Google Search
 * @param {string} query - Query string
 * @param {object} [options]
 * @returns {Promise<{ success: boolean, answer: string, results: Array<{ title: string, url: string, snippet: string }>, provider: string }>}
 */
async function searchWebLive(query, options = {}) {
  if (!query || typeof query !== 'string' || query.trim() === '') {
    return { success: false, answer: '', results: [], provider: 'none' };
  }

  const cleanQuery = query.trim();
  const tavilyKey = process.env.TAVILY_API_KEY;
  const serperKey = process.env.SERPER_API_KEY;

  let directAnswer = '';
  const searchResults = [];
  let primaryProvider = 'NONE';

  // 1. Serper Google Search (Real-time organic results & live scores)
  if (serperKey && !serperKey.includes('your_')) {
    try {
      console.log(`[Web Search] 🔍 Querying Serper Google Search for: "${cleanQuery}"...`);
      const serperResp = await axios.post(
        SERPER_API_URL,
        { q: cleanQuery, gl: 'in', hl: 'en' },
        {
          headers: {
            'X-API-KEY': serperKey.trim(),
            'Content-Type': 'application/json',
          },
          timeout: 10000,
        }
      );

      const organic = serperResp.data?.organic || [];
      const answerBox = serperResp.data?.answerBox?.answer || serperResp.data?.answerBox?.snippet;
      if (answerBox) {
        directAnswer = answerBox;
      }

      for (const item of organic.slice(0, 4)) {
        searchResults.push({
          title: item.title,
          url: item.link,
          snippet: item.snippet,
        });
      }

      if (searchResults.length > 0) {
        primaryProvider = 'SERPER_GOOGLE';
      }
    } catch (serperErr) {
      console.warn(`[Web Search] Serper error:`, serperErr.message);
    }
  }

  // 2. Tavily AI Search (Deep AI synthesis & factual Q&A)
  if (tavilyKey && !tavilyKey.includes('your_')) {
    try {
      console.log(`[Web Search] 🤖 Querying Tavily AI Search for: "${cleanQuery}"...`);
      const tavilyResp = await axios.post(
        TAVILY_API_URL,
        {
          api_key: tavilyKey.trim(),
          query: cleanQuery,
          include_answer: true,
          search_depth: 'basic',
          max_results: 4,
        },
        { timeout: 10000 }
      );

      if (tavilyResp.data?.answer && !directAnswer) {
        directAnswer = tavilyResp.data.answer;
      }

      if (searchResults.length === 0 && Array.isArray(tavilyResp.data?.results)) {
        for (const item of tavilyResp.data.results.slice(0, 4)) {
          searchResults.push({
            title: item.title,
            url: item.url,
            snippet: item.content,
          });
        }
        primaryProvider = 'TAVILY_AI';
      }
    } catch (tavilyErr) {
      console.warn(`[Web Search] Tavily error:`, tavilyErr.message);
    }
  }

  // 3. Google Custom Search API fallback (if configured & primary providers returned nothing)
  const googleKey = process.env.GOOGLE_SEARCH_API_KEY;
  const googleCx = process.env.GOOGLE_SEARCH_CX;
  if (!directAnswer && searchResults.length === 0 && googleKey && googleCx && !googleKey.includes('your_')) {
    try {
      console.log(`[Web Search] 🔎 Falling back to Google Custom Search for: "${cleanQuery}"...`);
      const gResp = await axios.get('https://www.googleapis.com/customsearch/v1', {
        params: { key: googleKey.trim(), cx: googleCx.trim(), q: cleanQuery, num: 4 },
        timeout: 10000,
      });
      const items = gResp.data?.items || [];
      for (const item of items.slice(0, 4)) {
        searchResults.push({
          title: item.title,
          url: item.link,
          snippet: item.snippet,
        });
      }
      if (searchResults.length > 0) {
        primaryProvider = 'GOOGLE_CUSTOM_SEARCH';
      }
    } catch (googleErr) {
      console.warn(`[Web Search] Google Custom Search error:`, googleErr.message);
    }
  }

  const success = Boolean(directAnswer || searchResults.length > 0);
  return {
    success,
    answer: directAnswer,
    results: searchResults,
    provider: primaryProvider,
  };
}

/**
 * Detects whether a message requires real-time web data (current events, movie box office,
 * prices, live scores, officeholders, or post-training-cutoff facts) and extracts the search query.
 * @param {string} text
 * @returns {{ isSearchRequest: boolean, query: string, reason: string }}
 */
function extractLiveSearchQuery(text) {
  if (!text || typeof text !== 'string') return { isSearchRequest: false, query: '', reason: '' };

  const trimmed = text.trim();
  if (trimmed.length < 4) return { isSearchRequest: false, query: '', reason: '' };

  // Guard: skip pure greetings / casual small talk / personal banter
  if (/^(?:hi|hello|hey|hii+|salam|assalam|namaste|ok|okay|haan|han|hm+|yes|no|nahi|thanks|shukriya|bye|good\s+(?:morning|night|evening|afternoon)|kaise\s+ho|kya\s+haal|what'?s\s+up|love\s+you|miss\s+you)[.!? ]*$/i.test(trimmed)) {
    return { isSearchRequest: false, query: '', reason: '' };
  }

  // 1. Explicit search prefixes: "search ...", "google ...", "find ...", "lookup ...", "tavily ..."
  const explicitMatch = trimmed.match(/^(?:search|google|find|lookup|look\s+up|tavily)\s+(?:for\s+|about\s+)?(.+)/i);
  if (explicitMatch && explicitMatch[1]) {
    return { isSearchRequest: true, query: explicitMatch[1].trim(), reason: 'EXPLICIT' };
  }

  // 2. Movie collections, box office, OTT release, reviews & entertainment facts (incl. Hinglish spellings/typos)
  if (
    /\b(box\s*office|collection|kamai|kamayi|kamaayi|kamaya|kamaye|makai|worldwide\s+gross|hit\s+or\s+flop|verdict|release\s+date|ott\s+release|netflix\s+release|prime\s+release|theatre|theater|imdb|rotten\s+tomatoes|movie\s+review|film\s+review|upcoming\s+movie|latest\s+movie|trailer\s+release|cast\s+of|who\s+directed)\b/i.test(trimmed) ||
    (/\b(movie|film|picture|series|show)\b/i.test(trimmed) && /\b(kitna|kitni|kitne|kab|kaisa|kaisi|hua|hui|hit|flop|earning|gross|review|story|cast|release|update|news|collection|kamai|makai)\b/i.test(trimmed))
  ) {
    // Normalize Hinglish typo/phrasing so Google/Serper returns crisp box office results
    let normalizedQuery = trimmed;
    if (/\b(makai|kamai|kamayi|kamaayi|kamaya|kamaye)\b/i.test(trimmed)) {
      normalizedQuery = trimmed
        .replace(/\b(makai|kamai|kamayi|kamaayi|kamaya|kamaye)\b/gi, 'box office collection')
        .replace(/\b(ka|ki|ke|kitna|kitni|kitne|hua|hui|hai)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }
    return { isSearchRequest: true, query: normalizedQuery || trimmed, reason: 'MOVIE_BOX_OFFICE' };
  }

  // 3. Live cricket, sports, scores, matches & schedules
  if (/\b(cricket\s+score|match\s+score|live\s+score|score\s+kya\s+hai|aaj\s+ka\s+match|ipl|t20|odi|test\s+match|world\s+cup|fifa|champions\s+league|f1|wwe|points\s+table|match\s+result|who\s+won|kisne\s+jeeta)\b/i.test(trimmed)) {
    return { isSearchRequest: true, query: trimmed, reason: 'SPORTS_LIVE' };
  }

  // 4. Current events, news, khabar, trending & recent year facts (2025/2026/2027)
  if (/\b(news|khabar|khabrein|samachar|headline|headlines|today\s+news|trending|aaj\s+ki\s+khabar|breaking\s+news|latest\s+news|current\s+affairs|latest\s+update|recent\s+update|aaj\s+kya\s+hua|abhi\s+kya\s+hua|happening\s+now|right\s+now|election\s+result|chunav|winner\s+of|2025|2026|2027)\b/i.test(trimmed)) {
    return { isSearchRequest: true, query: trimmed, reason: 'CURRENT_EVENTS' };
  }

  // 5. Real-time prices, rates, specs, launch dates & rankings
  if (/\b(price\s+in\s+india|price\s+today|rate\s+today|cost\s+of|kitne\s+ka\s+hai|gold\s+rate|silver\s+rate|petrol\s+rate|diesel\s+rate|iphone\s+\d+|net\s+worth|current\s+ranking|latest\s+version|launch\s+date)\b/i.test(trimmed)) {
    return { isSearchRequest: true, query: trimmed, reason: 'LIVE_FACT_PRICE' };
  }

  // 6. Current officeholders / time-sensitive factual questions
  if (/\b(current\s+(?:ceo|pm|prime\s+minister|president|cm|chief\s+minister|coach|captain|owner|chairman|director)|who\s+is\s+the\s+(?:current|new|present)|abhi\s+kaun\s+hai|naye\s+(?:ceo|pm|cm|captain|coach))\b/i.test(trimmed)) {
    return { isSearchRequest: true, query: trimmed, reason: 'CURRENT_FACT' };
  }

  // 7. Generic "latest / current / today / news" + question indicator
  if (/\b(latest|current|today|taaza|recent|newest)\b/i.test(trimmed) && /\?|kya|kaun|kitna|kitne|kab|kahan|when|who|what|how\s+much|which/i.test(trimmed)) {
    return { isSearchRequest: true, query: trimmed, reason: 'TIME_SENSITIVE_QUERY' };
  }

  return { isSearchRequest: false, query: '', reason: '' };
}

/**
 * Formats web search results for WhatsApp
 * @param {object} searchData
 * @param {string} query
 * @returns {string}
 */
function formatSearchSummaryForWhatsApp(searchData, query) {
  if (!searchData || !searchData.success) {
    return `🔍 *Live Web Search: "${query}"*\n\nMaaf kijiye, is vishay par koi taaza live jaankari nahi mil saki. Kripya doosre shabdon me search karein.`;
  }

  const lines = [`🌐 *Live Web Search:* _"${query}"_\n`];

  if (searchData.answer) {
    lines.push(`💡 *Quick Answer:*\n${searchData.answer.trim()}\n`);
  }

  if (searchData.results && searchData.results.length > 0) {
    lines.push(`📌 *Top Web Updates:*`);
    searchData.results.slice(0, 3).forEach((item, index) => {
      lines.push(`${index + 1}. *${item.title}*`);
      if (item.snippet) {
        lines.push(`   ${item.snippet.replace(/\n+/g, ' ').substring(0, 140)}...`);
      }
      if (item.url) {
        lines.push(`   🔗 ${item.url}`);
      }
      lines.push('');
    });
  }

  lines.push(`_Powered by Live AI Search Engine_`);
  return lines.join('\n');
}

module.exports = {
  searchWebLive,
  extractLiveSearchQuery,
  formatSearchSummaryForWhatsApp,
};
