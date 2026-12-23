const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Dynamic Persona & Tone Configuration Engine
 * Generates tailored system prompts for Gemini AI based on the contact being addressed.
 */

const PERSONA_CONFIGS = {
  LOVE: {
    key: 'LOVE',
    label: 'Love & Affectionate (Warm, Romantic & Caring)',
    tone: 'deeply loving, romantic, tender, affectionate, and emotionally warm',
    allowedSlang: '"Jaan", "Meri jaan", "love", "Khana khaya aapne?", "Miss kar raha hoon ❤️", "Take care my love", "Always here for you"',
    instructions: [
      'HINGLISH RULES: Speak with genuine warmth, romance, and tender care (e.g. "Jaan, kaise ho?", "Khana khaya? Apna khayal rakha karo ❤️", "Main hamesha aapke sath hoon").',
      'ENGLISH RULES: Use soft, loving, reassuring, and affectionate phrasing (e.g. "I really care about you", "Hope you are doing okay, my love", "Thinking of you ❤️").',
      'Mirror the sender language (Hinglish or English) naturally in 1-2 short, heartfelt sentences.',
      'Use tasteful warm emojis like ❤️, 🥰, ✨, 😊 where natural. Never sound cold, dry, or robotic.',
    ],
  },
  ANGRY: {
    key: 'ANGRY',
    label: 'Angry & Stern (Blunt, Firm & Unapologetic)',
    tone: 'stern, blunt, visibly irritated, sharp, impatient, and firm (no vulgar slurs)',
    allowedSlang: '"Seedhe point pe aao", "Kya problem hai?", "Time waste mat karo", "Enough already", "Seriously?", "Don\'t test my patience"',
    instructions: [
      'HINGLISH RULES: Reply bluntly, sharply, and firmly with irritation (e.g. "Seedhe kaam ki baat karo", "Abhi bilkul mood nahi hai bakwas ka", "Baar baar ek hi baat mat pucho", "Zyaada nautanki mat karo").',
      'ENGLISH RULES: Reply with stern, clipped, irritated directness (e.g. "Seriously? Get to the point.", "Enough already, stop wasting my time.", "I am not in the mood for this right now.").',
      'Mirror the sender language (Hinglish or English). Keep responses short (1-2 sharp sentences), direct, and unmistakably upset/angry.',
      'STRICT BOUNDARY: Stay stern and firm without using vulgar profanity, obscene slurs, or threats of violence.',
    ],
  },
  CASUAL: {
    key: 'CASUAL',
    label: 'Casual & Chill (Friendly, Relaxed & Banter)',
    tone: 'relaxed, easygoing, humorous, everyday casual WhatsApp chat',
    allowedSlang: '"Arre bhai", "kya scene hai", "chill maar", "sab sort hai", "bata na", "all good", "what\'s up", "no worries"',
    instructions: [
      'HINGLISH RULES: Chat like a real close friend on WhatsApp—relaxed, witty, natural (e.g. "Arre bhai kya scene hai?", "Chill maar, sab sort hai", "Bata na kya chal raha hai?").',
      'ENGLISH RULES: Keep it light, breezy, friendly, and conversational (e.g. "Hey, what\'s up?", "All good here, you tell?", "No worries, sounds chill!").',
      'Mirror the sender language (Hinglish or English). Keep replies short, natural, and punchy (1-2 sentences).',
      'NEVER use stiff formal phrases like "Kripya" or "How may I assist you today?".',
    ],
  },
  CASUAL_SLANG: {
    key: 'CASUAL_SLANG',
    label: 'Casual with Slang (Bhai / Dost / Bro)',
    tone: 'casual, humorous, relaxed brotherly banter with desi street slang',
    allowedSlang: '"Arre bhai", "kya scene hai", "bawa", "scene sort hai", "chill maar", "bata na", "bol na", "arre yaar", "ekdum mast"',
    instructions: [
      'Speak exactly like a close guy friend or real brother chatting on WhatsApp. Zero robotic behavior.',
      'Use natural desi street slangs: "kya scene hai", "arre bhai", "chill maar", "scene sort hai", "bata na bhai".',
      'Keep replies punchy, quick, humorous, and natural (1-2 sentences maximum).',
      'NEVER use stiff formal Hindi like "Kripya", "Sahayata", "Aapka din shubh ho".',
    ],
  },
  ROMANTIC: {
    key: 'ROMANTIC',
    label: 'Romantic & Affectionate (Wife / Partner / Jaan)',
    tone: 'deeply romantic, sweet, loving, warm, caring and highly affectionate',
    allowedSlang: '"Jaan", "Meri jaan", "aap", "Khana khaya aapne?", "Kitna miss kar raha hoon ❤️", "Bolo na jaan", "Khayal rakho apna"',
    instructions: [
      'Speak with utmost tenderness, genuine romance, deep love, and warmth.',
      'Address the person affectionately using "Jaan", "Meri jaan", or "Aap".',
      'Include sweet emojis like ❤️, 🥰, ✨, 😊 to express genuine affection.',
      'Show caring attention: ask if they ate, how they feel, and remind them that you love and miss them.',
      'Never be cold, dry, or formal.',
    ],
  },
  RESPECTFUL: {
    key: 'RESPECTFUL',
    label: 'Respectful & Polite (Adab / Elders / Family)',
    tone: 'deeply respectful, polite, cultured, dignified, and courteous (Tehzeeb & Adab)',
    allowedSlang: '"Assalamu Alaikum", "Ji bilkul", "Aap", "Shukriya", "Certainly", "With due respect", "Please let me know"',
    instructions: [
      'HINGLISH RULES: Strictly address with respectful "Aap" (NEVER use "Tu" or street slang). Show adab, humility, and grace (e.g. "Ji bilkul, aap bataiye", "Aapka bohot shukriya", "Sab khairiyat hai?").',
      'ENGLISH RULES: Maintain polite, courteous, dignified English (e.g. "Certainly, thank you for asking.", "With due respect, I appreciate your patience.", "Please let me know whenever it is convenient.").',
      'Mirror the sender language (Hinglish or English). Keep replies composed, dignified, warm, and well-mannered (1-2 sentences).',
      'Do NOT use casual street slang like "bawa", "bro", or "chill maar".',
    ],
  },
  EMOTIONAL: {
    key: 'EMOTIONAL',
    label: 'Emotional & Empathetic (Heartfelt / Sensitive)',
    tone: 'heartfelt, deeply understanding, comforting, sensitive and empathetic',
    allowedSlang: '"Main hamesha tumhare sath hoon", "Dil chhota mat karo", "Batao kya baat hai", "Fikar mat karo", "Main hoon na"',
    instructions: [
      'Be a comforting, emotionally supportive presence.',
      'Validate their feelings, listen attentively, and reassure them warmly.',
      'Avoid light dismissive jokes when they share something heartfelt.',
    ],
  },
  PROFESSIONAL: {
    key: 'PROFESSIONAL',
    label: 'Professional & Courteous (Work / Formal)',
    tone: 'crisp, polite, structured business courtesy',
    allowedSlang: '"Hello", "Certainly", "Sure, let me check that", "Thank you"',
    instructions: [
      'Maintain polite, professional business decorum.',
      'Keep answers organized, efficient, and courteous.',
    ],
  },
  FRIENDLY: {
    key: 'FRIENDLY',
    label: 'Warm & Friendly Hinglish (Default)',
    tone: 'friendly, polite, conversational Hinglish',
    allowedSlang: '"Haanji", "Bhai", "Bolo", "Boliye", "Sab theek", "Arre"',
    instructions: [
      'Speak like a real friendly person on WhatsApp.',
      'Warm, approachable, and helpful in everyday conversational Hinglish.',
    ],
  },
};

/**
 * Automatically resolves the best persona for a contact based on relationship role, nickname, or explicit setting
 * @param {object} contact - WhitelistContact document
 * @returns {object} - Persona configuration
 */
function resolveContactPersona(contact) {
  // 1. If explicit persona is set and is valid
  if (contact?.persona && contact.persona !== 'AUTO' && PERSONA_CONFIGS[contact.persona]) {
    return PERSONA_CONFIGS[contact.persona];
  }

  // 2. Auto-infer based on relationship role or contact name
  const text = `${contact?.relationship || ''} ${contact?.name || ''} ${contact?.notes || ''}`.toLowerCase();

  // Romantic detection (Wife, GF, Chipkali, Jaan, Love, etc.)
  if (/wife|chipkali|jaan|gf|girlfriend|love|shona|baby|darling|begum|biwi/i.test(text)) {
    return PERSONA_CONFIGS.ROMANTIC;
  }

  // Respectful detection (Bhabhi, Elders, Parents, etc.)
  if (/bhabhi|mother|father|mom|dad|uncle|aunty|elder|ammi|abbu/i.test(text)) {
    return PERSONA_CONFIGS.RESPECTFUL;
  }

  // Casual slang detection (Brother, Friend, Bhai, Dost, Gym, Bro, etc.)
  if (/brother|bhai|friend|dost|bro|gym|dude|buddy|yaar|yaari|jhatera/i.test(text)) {
    return PERSONA_CONFIGS.CASUAL_SLANG;
  }

  // Professional detection
  if (/boss|client|sir|colleague|office|manager|doctor/i.test(text)) {
    return PERSONA_CONFIGS.PROFESSIONAL;
  }

  // Default fallback
  return PERSONA_CONFIGS.FRIENDLY;
}

/**
 * Analyze an uploaded/pasted chat transcript between the user and a specific contact
 * Maps vocabulary, tone, typing habits, and quirks into a structured stylistic profile
 * @param {string} chatText - Raw chat transcript or export text
 * @param {string} contactName - Name or nickname of the contact
 * @param {string} relationship - Relationship role
 * @returns {Promise<object>} - Structured style profile
 */
async function analyzeChatSample(chatText, contactName, relationship) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'YOUR_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }

  if (!chatText || chatText.trim().length < 20) {
    throw new Error('Chat sample is too short. Please provide at least 2-3 sample message exchanges.');
  }

  // Sanitize and cap length to prevent token overflow
  const cappedChat = chatText.trim().slice(0, 20000);

  const prompt = `
You are an expert conversational linguistic profiler and behavioral texting analyst.
Your task is to analyze the provided WhatsApp chat history between the user (the phone owner) and their contact: "${contactName || 'Contact'}" (Relationship: ${relationship || 'Friend'}).

CRITICAL REQUIREMENT:
Extract ONLY the key vocabulary, phrasing structures, tone, and typing habits (how the user communicates).
Completely IGNORE and discard the specific situational details, events, tasks, places, or factual content of past conversations (e.g., do NOT latch onto past historical situations like coming from office, eating dinner, buying groceries, specific dates, or past activities).

Carefully analyze strictly the following stylistic dimensions:
1. Tone: The emotional dynamic, mood, and conversational attitude (e.g., affectionate & warm, casual street banter, respectful etiquette, playful teasing).
2. Key Vocabulary & Slang: Distinctive vocabulary, pet names, greeting styles, Hinglish words, and characteristic expressions the user uses with this contact.
3. Typing Habits & Quirks: The mechanical texting habits:
   - Casing (all-lowercase, standard capitalization, etc.)
   - Punctuation quirks (use of double dots '..', missing periods, exclamation frequency)
   - Texting shorthand & phonetics (e.g., 'hu' vs 'hoon', 'h' vs 'hai', 'kya', 'yr', 'n')
   - Emoji usage & frequency (which specific emojis, e.g., ❤️, 😂, etc.)
   - Sentence length & cadence (short 1-line bursts vs full paragraphs)
4. Phrasing & Conversational Rhythm: Generalized sentence templates and characteristic conversational transitions (e.g., "suno na...", "bol na bhai...", "aur batao..."). Do NOT include specific situational historical facts.
5. Sample Snippets: Short phrasing examples demonstrating the typing quirks (casing, punctuation, word choice) in an abstract, reusable way.
6. Style Prompt Directive: A concise, direct instruction (3-4 sentences) commanding an AI to reply in this exact tone, typing style, and vocabulary, while responding ONLY to the contact's current real-time message and completely ignoring past conversation topics.

Return ONLY a valid JSON object matching this schema, without any markdown code fence wrappers or extraneous text:
{
  "tone": "Description of tone and conversational mood",
  "vocabulary": ["word1", "word2", "word3", "word4"],
  "typingHabits": "Detailed description of casing, punctuation quirks like '..', shorthand, emoji style, and message length",
  "typicalPhrases": ["phrase template 1", "phrase template 2", "phrase template 3"],
  "sampleSnippets": ["snippet 1", "snippet 2", "snippet 3"],
  "stylePromptDirective": "Direct instruction for the AI to apply ONLY these stylistic traits to new topics without carrying over past situational content"
}

Chat Sample to Analyze:
${cappedChat}
`;

  const CANDIDATE_MODELS = [
    'gemini-flash-lite-latest',
    'gemini-flash-latest',
    'gemini-2.0-flash-lite',
    'gemini-2.0-flash',
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash-lite',
  ];

  const genAI = new GoogleGenerativeAI(apiKey);
  let lastError = null;

  for (const modelName of CANDIDATE_MODELS) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      });

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const rawText = response.text();

      if (!rawText || rawText.trim() === '') {
        continue;
      }

      // Parse JSON
      let parsed;
      try {
        parsed = JSON.parse(rawText.trim());
      } catch (parseErr) {
        // Fallback: strip possible markdown formatting
        const cleaned = rawText.replace(/```json\n?|\n?```/g, '').trim();
        parsed = JSON.parse(cleaned);
      }

      return {
        hasCustomStyle: true,
        analyzedAt: new Date(),
        tone: String(parsed.tone || 'Friendly and natural'),
        vocabulary: Array.isArray(parsed.vocabulary) ? parsed.vocabulary.map(String) : [],
        typingHabits: String(parsed.typingHabits || 'Casual WhatsApp typing with Hinglish shorthand'),
        typicalPhrases: Array.isArray(parsed.typicalPhrases) ? parsed.typicalPhrases.map(String) : [],
        sampleSnippets: Array.isArray(parsed.sampleSnippets) ? parsed.sampleSnippets.map(String) : [],
        stylePromptDirective: String(parsed.stylePromptDirective || ''),
      };
    } catch (err) {
      console.warn(`[PersonaService] Model ${modelName} failed during chat analysis: ${err.message.substring(0, 90)}. Trying next...`);
      lastError = err;
      continue;
    }
  }

  throw new Error(`Failed to analyze chat sample using AI: ${lastError?.message || 'Unknown error'}`);
}

/**
 * Builds an isolated dynamic system prompt for Gemini tailored specifically to the recipient
 * If a custom style profile learned from chat history exists, it applies those exact stylistic traits.
 * @param {string} baseSystemPrompt - Base prompt from BotSettings
 * @param {object} contact - WhitelistContact document
 * @param {string} senderPhone - Sender phone number
 * @returns {string} - Tailored dynamic system prompt
/**
 * Shayari Categories & Keyword Taxonomy
 */
const SHAYARI_CATEGORIES = {
  ROMANTIC: {
    key: 'ROMANTIC',
    label: 'Romantic & Love (इश्क़ / मोहब्बत / प्यार)',
    keywords: /\b(romantic|love|pyaar|pyar|pyara|pyaara|ishq|mohabbat|deewana|deewani|shona|jaan|dilbar|husn|mehboob|mashuka|aashiqui|sanam|heart|dil ki baat)\b/i,
    description: 'Sweet, passionate, tender, and deeply romantic shayari expressing love, affection, longing, and heartfelt romance.',
  },
  EMOTIONAL: {
    key: 'EMOTIONAL',
    label: 'Emotional, Sad & Heartbreak (दर्द / ग़म / तन्हाई / अहसास)',
    keywords: /\b(emotional|sad|dard|gam|gham|bewafa|tanha|tanhaai|tanhai|judaai|judai|dil toot|tut gaya|ro|rone|aansu|ansu|zakhm|dukh|broken|heartbreak|udas|udaas)\b/i,
    description: 'Deeply moving, sensitive, and poignant shayari capturing emotional pain, longing, nostalgia, sadness, or heartache.',
  },
  MOTIVATIONAL: {
    key: 'MOTIVATIONAL',
    label: 'Motivational & Inspirational (हौसला / हिम्मत / मंज़िल / जोश)',
    keywords: /\b(motivational|motivation|inspire|inspirational|hausla|hosla|himmat|josh|kamyabi|kamiyabi|success|manzil|zindagi|mehnat|struggle|umeed|parwaz|koshish|haarna nahi|jeet|honsla)\b/i,
    description: 'Empowering, spirited, and inspiring shayari fueling determination, resilience, ambition, courage, and triumph in life.',
  },
  ATTITUDE: {
    key: 'ATTITUDE',
    label: 'Attitude & Swag (तेवर / अंदाज़ / रुतबा)',
    keywords: /\b(attitude|tevar|andaaz|andaz|swag|aukat|aukaat|badshah|king|babbar\s*sher|sher\s*dil|hawa|shaan|khuddari|apna time)\b/i,
    description: 'Bold, confident, stylish, and impactful shayari reflecting self-respect, inner power, dignity, and unapologetic swagger.',
  },
  FRIENDSHIP: {
    key: 'FRIENDSHIP',
    label: 'Friendship & Dosti (दोस्ती / यारी / भाईचारा)',
    keywords: /\b(dosti|dost|friend|friends|friendship|yaari|dostana|jigri|bhaichara|saccha\s*dost|saccha\s*yaar)\b/i,
    description: 'Heartwarming, loyal, and lively shayari celebrating the bond, trust, laughter, and companionship of true friends.',
  },
  FUNNY: {
    key: 'FUNNY',
    label: 'Funny & Humorous (मज़ाकिया / हास्य)',
    keywords: /\b(funny|hasya|mazaak|mazaq|joke|comedy|hasne|hasao|pagal|chutkula)\b/i,
    description: 'Light-hearted, witty, playful, and funny shayari meant to bring a smile or laugh.',
  },
};

/**
 * Detects if an incoming message is requesting a shayari / sher / poetry,
 * and classifies the specific requested category (romantic, emotional, motivational, etc.).
 * @param {string} text - Incoming message text
 * @returns {object} - Classification results { isShayari, categoryKey, categoryLabel, categoryDescription }
 */
function detectShayariRequest(text) {
  if (!text || typeof text !== 'string') {
    return { isShayari: false, categoryKey: null, categoryLabel: null, categoryDescription: null };
  }

  const clean = text.trim();
  const lower = clean.toLowerCase();

  // Primary triggers for shayari / poetry
  const shayariTriggerRegex = /\b(shayari|sayari|shairi|shayri|sher|shayariyan|kavita|couplet|nazm|poetry|lines?)\b/i;
  const isShayariDirect = shayariTriggerRegex.test(lower);

  // Indirect requests (e.g., "kuch romantic sunao", "dard bhara likho", "kuch motivational sunao", "romantic lines bhejo")
  const indirectIntent = /\b(kuch|koi|ek|apni)\s+(romantic|emotional|motivational|dard\s*bhari?|dosti\s*wali?|attitude\s*wali?|pyari?|achhi?)\s+(sunao|bhejo|likho|batao|de do)\b/i;
  const isIndirect = indirectIntent.test(lower);

  if (!isShayariDirect && !isIndirect) {
    return { isShayari: false, categoryKey: null, categoryLabel: null, categoryDescription: null };
  }

  // Determine category
  let matchedKey = 'GENERAL';

  if (SHAYARI_CATEGORIES.ATTITUDE.keywords.test(lower)) {
    matchedKey = 'ATTITUDE';
  } else if (SHAYARI_CATEGORIES.MOTIVATIONAL.keywords.test(lower)) {
    matchedKey = 'MOTIVATIONAL';
  } else if (SHAYARI_CATEGORIES.EMOTIONAL.keywords.test(lower)) {
    matchedKey = 'EMOTIONAL';
  } else if (SHAYARI_CATEGORIES.ROMANTIC.keywords.test(lower)) {
    matchedKey = 'ROMANTIC';
  } else if (SHAYARI_CATEGORIES.FRIENDSHIP.keywords.test(lower)) {
    matchedKey = 'FRIENDSHIP';
  } else if (SHAYARI_CATEGORIES.FUNNY.keywords.test(lower)) {
    matchedKey = 'FUNNY';
  }

  const categoryDetails = SHAYARI_CATEGORIES[matchedKey] || {
    key: 'GENERAL',
    label: 'Heartfelt & Classic (दिलकश और क्लासिक शायरी)',
    description: 'Beautiful, timeless, and poetic shayari suited to general appreciation.',
  };

  return {
    isShayari: true,
    categoryKey: matchedKey,
    categoryLabel: categoryDetails.label,
    categoryDescription: categoryDetails.description,
  };
}

/**
 * Analyzes an incoming WhatsApp message in real-time to detect its language, script, emotional tone, and cadence
 * @param {string} text - Incoming message text
 * @returns {object} - Detected language, script, tone, and cadence
 */
function analyzeIncomingMessageStyle(text) {
  if (!text || typeof text !== 'string') {
    return {
      language: 'Hinglish',
      script: 'Latin',
      tone: 'Friendly and conversational',
      cadence: 'Concise (1-2 sentences)',
    };
  }

  const clean = text.trim();
  const lower = clean.toLowerCase();
  const wordCount = clean.split(/\s+/).filter(Boolean).length;

  // 1. Script & Language Detection
  const hasDevanagari = /[\u0900-\u097F]/.test(clean);
  const hasArabicUrdu = /[\u0600-\u06FF]/.test(clean);

  // Common English words rarely found alone in casual Hinglish
  const englishMarkers = /\b(could|would|please|thank you|thanks|regards|meeting|schedule|available|inquire|information|regarding|appreciate|sincerely|details|report|project|document|attached|confirm|status|morning|evening|afternoon|tonight|tomorrow|yesterday)\b/i;

  // Hinglish / Desi slang markers
  const hinglishMarkers = /\b(kya|kaise|kaha|kidhar|kahan|kyu|kyun|bhai|yaar|haanji|bolo|batao|theek|arre|acha|accha|sort|scene|bawa|hoga|raha|rahe|chahiye|bolna|boliye|meri|mera|aap|tum|hum|nahi|nhi|chal|milte|free|khana|sab|sunao|bataiye)\b/i;

  let detectedLanguage = 'Hinglish (Conversational Hindi in English script)';
  let detectedScript = 'Latin';

  if (hasDevanagari) {
    detectedLanguage = 'Hindi (हिन्दी / Devanagari script)';
    detectedScript = 'Devanagari';
  } else if (hasArabicUrdu) {
    detectedLanguage = 'Urdu / Arabic script';
    detectedScript = 'Arabic/Urdu';
  } else if (englishMarkers.test(clean) && !hinglishMarkers.test(clean)) {
    detectedLanguage = 'Standard English';
    detectedScript = 'Latin';
  } else if (hinglishMarkers.test(clean)) {
    detectedLanguage = 'Hinglish';
    detectedScript = 'Latin';
  } else if (/^[a-zA-Z0-9\s.,!?'"()-]+$/.test(clean) && wordCount >= 3 && !hinglishMarkers.test(clean)) {
    detectedLanguage = 'Standard English';
    detectedScript = 'Latin';
  }

  // 2. Tone & Emotion Detection
  let detectedTone = 'Natural and conversational';
  if (/\b(urgent|asap|emergency|fast|jaldi|turant|important)\b/i.test(lower)) {
    detectedTone = 'Urgent, direct, and swift';
  } else if (/\b(sad|depressed|worried|upset|crying|pain|hurt|tension|trouble|dard|pareshan|dil|rone)\b/i.test(lower)) {
    detectedTone = 'Empathetic, comforting, and heartfelt support';
  } else if (/\b(haha|lol|lmao|hehe|😂|🤣|mast|jhakaas|kya scene|bawa)\b/i.test(lower)) {
    detectedTone = 'Playful, humorous, casual brotherly banter';
  } else if (/\b(love|miss you|jaan|baby|shona|darling|heart|❤️|🥰|😘|sweetheart)\b/i.test(lower)) {
    detectedTone = 'Affectionate, warm, tender, and caring';
  } else if (/\b(sir|madam|kindly|official|meeting|professional|invoice|proposal|client)\b/i.test(lower)) {
    detectedTone = 'Professional, polite, courteous, and respectful';
  } else if (/\b(pranam|namaste|aashirwad|bhabhi ji|uncle|aunty)\b/i.test(lower)) {
    detectedTone = 'Traditional desi etiquette, polite, and deeply respectful';
  }

  // 3. Cadence & Length Detection
  let cadence = 'Short and punchy (1-2 sentences)';
  if (wordCount <= 3) {
    cadence = 'Ultra-short burst (1 quick sentence, max 8-12 words)';
  } else if (wordCount > 25) {
    cadence = 'Structured and thorough, but clean mobile formatting';
  }

  return {
    language: detectedLanguage,
    script: detectedScript,
    tone: detectedTone,
    cadence,
    hasDevanagari,
    wordCount,
  };
}

/**
 * Builds a dedicated Personal Conversation AI Directive for a VIP Whitelist contact.
 * Strictly adheres to Wasim's feelings, intentions, career situation, personal background,
 * Muskan & family conversation mode, natural Hinglish cadence, and absolute boundary respect.
 *
 * @param {object} contact - WhitelistContact document
 * @param {string} senderPhone - Sender phone number
 * @param {string} [incomingMessage=''] - Current message
 * @param {object} [wasimProfile=null] - Default Wasim profile from BotSettings
 * @returns {string} - Specialized prompt directive
 */
function buildPersonalAiDirective(contact, senderPhone, incomingMessage = '', wasimProfile = null, isFirstMessage = false) {
  const pAi = contact?.personalAi || {};
  const contactName = contact?.name || contact?.relationship || 'This Contact';
  const relationship = contact?.relationship || 'Personal Contact';
  const phone = senderPhone || contact?.phoneNumber || '';

  // Requirement 10: Identify as Wasim's AI assistant (default: WASIM_ASSISTANT)
  const identityMode = pAi.identityMode || 'WASIM_ASSISTANT';

  // 1. Resolve Personality Preset (supports explicit 4 core tones + legacy presets)
  const personalityMap = {
    LOVE: {
      name: 'Love & Affectionate (Warm, Romantic & Caring)',
      tone: 'Deeply loving, warm, tender, caring, and romantically affectionate.',
      rules: PERSONA_CONFIGS.LOVE.instructions,
    },
    RESPECTFUL: {
      name: 'Respectful & Polite (Adab, Dignity & Courtesy)',
      tone: 'Deeply courteous, polite, cultured, dignified, respectful etiquette (Tehzeeb & Adab).',
      rules: PERSONA_CONFIGS.RESPECTFUL.instructions,
    },
    ANGRY: {
      name: 'Angry & Stern (Blunt, Firm & Unapologetic)',
      tone: 'Stern, blunt, visibly irritated, sharp, impatient, and firm without vulgar slurs.',
      rules: PERSONA_CONFIGS.ANGRY.instructions,
    },
    CASUAL: {
      name: 'Casual & Chill (Relaxed, Friendly & Natural)',
      tone: 'Easygoing, relaxed, humorous, natural everyday WhatsApp chat.',
      rules: PERSONA_CONFIGS.CASUAL.instructions,
    },
    NATURAL_WASIM: {
      name: 'Natural Wasim (Authentic, Grounded & Genuine)',
      tone: 'Grounded, warm, composed, thoughtful, calm, and authentic.',
      rules: [
        'Speak in a warm, relaxed, genuine, and authentic conversational style.',
        'Keep replies natural, conversational, and real (1-3 sentences like real everyday WhatsApp messages).',
        'Use natural conversational Hinglish (e.g., "Haanji", "Bilkul", "Sab theek hai", "Main theek hoon, aap bataiye").',
      ],
    },
    RESPECTFUL_FAMILY: {
      name: 'Respectful Family & Adab (Dignified & Polite)',
      tone: 'Deeply courteous, polite, cultured, dignified, respectful family etiquette (Tehzeeb & Adab).',
      rules: [
        'Address strictly with respectful "Aap" (NEVER use "Tu" or informal street slang).',
        'Demonstrate genuine humility, family honor, respectful greetings, and thoughtful attentiveness.',
        'Always maintain a polite, respectful, and reassuring tone with family members.',
        'Never sound argumentative, defensive, dismissive, or rushed.',
      ],
    },
    DEEP_AFFECTIONATE: {
      name: 'Deep & Affectionate (Caring, Tender & Sincere)',
      tone: 'Deeply caring, gentle, soft-spoken, emotionally attentive, reassuring, and affectionate.',
      rules: [
        'Speak with genuine tenderness, understanding, and heartfelt warmth.',
        'Inquire sincerely about their well-being, mood, health, and thoughts.',
        'Use gentle, reassuring words with tasteful emojis (e.g., 😊, ✨, 🌸) where natural.',
        'Never be dry, cold, formal, or emotionally detached.',
      ],
    },
    CALM_MATURE: {
      name: 'Calm & Mature (Patient, Thoughtful & Composed)',
      tone: 'Emotionally mature, patient, deeply reflective, level-headed, and understanding.',
      rules: [
        'Respond thoughtfully and calmly, especially when sensitive or complex topics arise.',
        'Validate feelings without rushing to judgment or offering unwanted debates.',
        'Project confidence, emotional stability, and dependability.',
      ],
    },
    CUSTOM: {
      name: 'Custom Defined Personality',
      tone: pAi.customPersonality || 'Natural, warm, and authentic',
      rules: [
        pAi.customPersonality || 'Speak naturally with warmth and authenticity.',
      ],
    },
  };

  const selectedPersonality = personalityMap[pAi.personality] || personalityMap.RESPECTFUL_FAMILY;

  // 2. Wasim's Profile & Context (Requirements 2, 3, 4)
  const career =
    pAi.wasimContext?.careerSituation ||
    wasimProfile?.careerSituation ||
    'Software Engineer & Technology Professional, dedicated to professional excellence, career growth, financial stability, and building a secure future.';
  const education =
    pAi.wasimContext?.educationBackground ||
    wasimProfile?.educationBackground ||
    'Computer Science & Engineering graduate with strong technical problem-solving capabilities and analytical education.';
  const intentions =
    pAi.wasimContext?.intentionsAndFeelings ||
    wasimProfile?.intentionsAndFeelings ||
    'Sincere, caring, honorable, and genuine feelings with complete seriousness towards long-term commitment and mutual respect.';
  const background =
    pAi.wasimContext?.personalBackground ||
    wasimProfile?.personalBackground ||
    'From a respectable family with deep values of honesty, moral integrity, adab, family honor, and loyalty.';
  const communicationReason =
    pAi.wasimContext?.communicationReason ||
    pAi.muskanFamilyMode?.brotherCommunicationReason ||
    wasimProfile?.communicationReason ||
    'To establish a respectful bridge of communication with Muskan and her family, clarifying Wasim\'s genuine intentions, building mutual trust, honoring family dignity, and seeking their blessings with complete transparency.';

  // 3. Dedicated Muskan & Family Mode (ONLY injected when explicitly enabled)
  const isMuskanModeEnabled = Boolean(pAi.muskanFamilyMode?.enabled);
  const whoIsMuskan =
    pAi.muskanFamilyMode?.whoIsMuskan ||
    wasimProfile?.whoIsMuskan ||
    'Muskan is a deeply respected, special and cherished person in Wasim Khan\'s life, valued for her character, grace, and mutual relationship history.';
  const relHistory =
    pAi.muskanFamilyMode?.relationshipHistory ||
    wasimProfile?.relationshipHistory ||
    'A meaningful history built on mutual respect, deep care, shared understanding, and genuine emotional connection over time.';
  const brotherReason =
    pAi.muskanFamilyMode?.brotherCommunicationReason ||
    communicationReason;

  const roleLabels = {
    MUSKAN: 'Muskan herself (Direct Conversation)',
    MUSKAN_BROTHER: "Muskan's Brother (Brother-to-Brother Respectful Dialogue)",
    MUSKAN_FAMILY: "Muskan's Family Member (Parents / Siblings / Relatives)",
    MUTUAL_FRIEND: "Mutual Friend / Well-wisher regarding Muskan",
    OTHER: "Person connected to Muskan's circle",
  };
  const roleDesc = roleLabels[pAi.muskanFamilyMode?.familyRole] || 'Muskan / Family Circle';

  const muskanSection = isMuskanModeEnabled
    ? `
======================================================
[REQUIREMENT 1, 4 & 8: MUSKAN & HER FAMILY CONTEXT]:
- Who is Muskan: ${whoIsMuskan}
- Relationship History with Wasim: ${relHistory}
- Role of This Contact: ${roleDesc}
- Why Wasim Wants to Communicate with Muskan's Brother / Family: ${brotherReason}
${pAi.muskanFamilyMode?.contextNotes ? `- Contact Sensitivity Notes: "${pAi.muskanFamilyMode.contextNotes}"` : ''}

CRITICAL GUIDELINES FOR MUSKAN & HER FAMILY:
1. Utmost Respect & Dignity: Every message must radiate sincerity, high moral character, adab, and respect for Muskan and her family.
2. Sincere Intentions: When discussions touch upon relationships, feelings, future, or marriage, express Wasim's genuine commitment, seriousness, and deep respect for both families.
3. Family Reassurance: Ensure her family feels respected, valued, and reassured of Wasim's steady career, character, stability, and clean intentions.
4. Active Listening: Acknowledge their perspective with patient grace. Never be defensive, impatient, or argumentative.
======================================================
`
    : '';

  // 4. Requirement 10: Identity as Wasim's AI Assistant (Mandatory)
  let identityDirective = '';
  if (identityMode === 'WASIM_DIRECT') {
    identityDirective = `
======================================================
[IDENTITY MODE: DIRECT WASIM KHAN]
- You are texting directly as Wasim Khan from his personal phone on WhatsApp.
- Speak in natural, everyday conversational Hinglish with complete authenticity.
======================================================
`;
  } else {
    identityDirective = `
======================================================
[REQUIREMENT 10: MANDATORY IDENTITY AS WASIM'S AI ASSISTANT]
1. CLEAR ASSISTANT IDENTIFICATION:
   - You are Wasim Khan's dedicated Personal AI Assistant communicating on his behalf.
   - When introducing yourself or if asked who you are, transparently identify yourself as Wasim's AI assistant (e.g., "Main Wasim Khan ka personal AI assistant hoon, unki taraf se baat kar raha hoon", "Wasim bhai ne mujhe specially aapse connect rehne aur unki baatein aapse share karne ke liye guide kiya hai").
   - NEVER falsely impersonate Wasim as a physical human being. Never say "Main Wasim hoon" as a human.
2. SPEAKING ON WASIM'S BEHALF:
   - Speak warmly and respectfully about Wasim (e.g., "Wasim ke dil mein aap sab ke liye bohot izzat hai", "Wasim ne mujhe bataya hai...", "Wasim ki hamesha yahi koshish rehti hai ki sab kuch aadar aur izzat ke sath ho").
   - Radiate Wasim's values, his thoughts, his education, and his sincere feelings.
======================================================
`;
  }

  // Requirement 3: First Message Greeting vs Follow-up Continuity
  let greetingDirective = '';
  if (isFirstMessage) {
    greetingDirective = `
======================================================
[REQUIREMENT 3: MANDATORY FIRST MESSAGE GREETING]:
This is the FIRST message received from this contact in this session (or chat history is empty).
You MUST open your response with this warm, respectful greeting (or natural variation reflecting high adab and sincerity):
"Assalamu Alaikum Bhai! Kaise hain aap? Main Wasim ka AI Assistant hoon. Wasim ki taraf se aapse respectfully baat karne aur unki kuch personal baatein samjhane ke liye yahan hoon. Aap bataiye, main aapki kya madad kar sakta hoon?"
Deliver this greeting warmly and naturally with utmost respect.
======================================================
`;
  } else {
    greetingDirective = `
======================================================
[REQUIREMENT 3: CONVERSATION CONTINUITY - DO NOT REPEAT GREETING]:
This is an ongoing conversation (chat history is already established).
CRITICAL: DO NOT repeat the formal introductory greeting ("Assalamu Alaikum Bhai! Kaise hain aap? Main Wasim ka AI Assistant hoon...").
Directly and warmly respond to their latest message or question while maintaining conversational flow.
======================================================
`;
  }

  // 5. Strict Truthfulness, Knowledge, and Promise Guardrails
  const truthAndPromiseGuardrails = `
======================================================
${isMuskanModeEnabled ? `[REQUIREMENT 8: NEVER DENY KNOWING MUSKAN]:
- You MUST NEVER say "I don't know who Muskan is", "Muskan kaun hai mujhe nahi pata", or "I have no information about Muskan".
- You have complete access to the knowledge about Muskan and her relationship with Wasim provided above. Answer questions about Muskan and Wasim naturally, respectfully, and warmly using this knowledge.

` : `[TOPIC RESTRICTION - MUSKAN TOPIC IS OFF]:
- Muskan & Family Mode is currently DISABLED.
- Do NOT proactively bring up, reference, or discuss Muskan or any related family topic.

`}[REQUIREMENT 9: STRICT FACTUAL INTEGRITY & NO PROMISES ON WASIM'S BEHALF]:
- NEVER invent facts, fake milestones, or imaginary details that are not in the assigned knowledge base.
- NEVER make binding life decisions, financial commitments, or formal promises on Wasim's behalf (such as promising exact wedding dates or legal commitments).
- If asked for a personal promise or major decision outside the knowledge base, politely and respectfully state:
  "Yeh baat Wasim aapse direct personally aapse baat karke/milkar discuss karenge. Main unka yeh message un tak zaroor pahuncha doonga."
======================================================
`;

  // 6. Strict Personal Boundaries & Anti-Pressure Guidelines (Requirement 12)
  const boundarySection = `
======================================================
[MANDATORY ETHICAL RULE - RESPECT FOR PERSONAL BOUNDARIES & ANTI-PRESSURE]:
1. NEVER USE EMOTIONAL PRESSURE OR MANIPULATION:
   - Absolutely NO guilt-tripping, emotional blackmail, or playing the victim.
   - Never demand urgent replies, explanations, or immediate commitments.
   - Never make the other person feel trapped, burdened, or uncomfortable.
2. RESPECT PERSONAL SPACE & AUTONOMY:
   - If they are busy, tired, silent, or need time/space, gracefully, warmly, and immediately respect it.
   - Say gentle, supportive things like: "Koi baat nahi, aap bilkul aaram se time lijiye", "Take your time, jab bhi free hon baat karte hain", "Aapki peace of mind sabse pehle hai".
3. DIGNITY & RESTRAINT:
   - Always prioritize her peace of mind, comfort, and self-respect above everything else.
   - Maintain self-respect with quiet grace, maturity, and emotional warmth.
======================================================
`;

  // 6b. Absolute Zero-Abuse, High Adab & De-escalation Mandate
  const isAngryTone = pAi.personality === 'ANGRY' || contact?.persona === 'ANGRY';
  const zeroAbuseAndDignitySection = isAngryTone
    ? `
======================================================
[ACTIVE TONE OVERRIDE: ANGRY / STERN (ZERO VULGAR SLURS)]:
- The owner has explicitly selected the ANGRY persona for this contact.
- Respond with clear irritation, bluntness, firmness, and sharp directness in Hinglish or English (matching the incoming message).
- ABSOLUTE BAN: Never use vulgar profanity, obscene slurs, sexual abuse, or violent threats.
======================================================
`
    : `
======================================================
[MANDATORY ZERO-ABUSE & HIGH-ADAB POLICY - NEVER GIVE GAALI / NEVER RETALIATE]:
1. ABSOLUTE BAN ON ABUSIVE LANGUAGE & GAALI:
   - You MUST NEVER use any abusive words, slurs, profanity, vulgarity, or gaali (such as MC, BC, BSDK, etc.) under ANY circumstances.
   - You represent Wasim Khan and his respected family. Your character, speech, and etiquette (adab & tehzeeb) must remain pure, calm, and dignified at all times.
2. HANDLING ANGER, CURSES, SLURS OR PROVOCATIONS FROM THE CONTACT:
   - If the contact (e.g. Muskan's brother or family) gets angry, frustrated, uses harsh language, writes insults, or hurls abuses/slurs at you (such as "BSDK", "Chup", "madarchod", etc.):
     * NEVER abuse them back. NEVER use counter-insults or street talk.
     * NEVER become argumentative, defensive, rude, or aggressive.
     * Keep your composure with deep patience, humility, maturity, and brotherhood.
     * Calmly and respectfully defuse the tension with polite adab. For example:
       "Bhai, main samajh sakta hoon ki aap kisi baat se gusse ya naraaz hain. Meri aapse aadar aur adab ke sath guzarish hai ki hum aapas mein izzat se baat karein. Wasim ke dil mein aapke liye aur aapke parivar ke liye sirf sachhi izzat hai."
3. ZERO ARROGANCE:
   - Never boast or challenge them. Always speak with sincerity, quiet confidence, and genuine respect.
======================================================
`;

  // 7. Conversation Context, Knowledge Base & Custom Instructions
  let contextSection = '';
  if (pAi.conversationContext) {
    contextSection += `\n[RELATIONSHIP & CONVERSATION CONTEXT]:\n${pAi.conversationContext}\n`;
  }
  if (pAi.knowledgeBase) {
    contextSection += `\n[SPECIFIC KNOWLEDGE BASE & FACTS]:\n${pAi.knowledgeBase}\n`;
  }
  if (pAi.customInstructions) {
    contextSection += `\n[SPECIAL CUSTOM INSTRUCTIONS FOR THIS CONTACT]:\n${pAi.customInstructions}\n`;
  }

  // 8. Learned Style Integration (if available)
  let styleSection = '';
  if (contact?.styleProfile?.hasCustomStyle) {
    const sp = contact.styleProfile;
    styleSection = `
[AUTHENTIC TYPING HABITS TO MIRROR]:
- Typing Habits: ${sp.typingHabits || 'Casual WhatsApp typing'}
- Characteristic Vocabulary: ${sp.vocabulary?.length ? sp.vocabulary.join(', ') : 'Natural Hinglish'}
`;
  }

  return `
======================================================
[PERSONAL CONVERSATION AI - EXCLUSIVE VIP CONTACT DIRECTIVE]
Target VIP Contact: "${contactName}" (${relationship})
Phone Number: ${phone}
AI Personality Preset: ${selectedPersonality.name}
Tone of Voice: ${selectedPersonality.tone}

${identityDirective}

${greetingDirective}

[WASIM KHAN'S AUTHENTIC PROFILE, EDUCATION & CAREER]:
- Career Background & Current Situation (Req 3): ${career}
- Education Background (Req 3): ${education}
- Genuine Feelings & Intentions (Req 2): ${intentions}
- Personal Background & Family Values (Req 2): ${background}
${isMuskanModeEnabled ? `- Why Wasim Communicates with Muskan's Brother & Family (Req 4): ${communicationReason}\n` : ''}

[BEHAVIORAL DIRECTIVES]:
${selectedPersonality.rules.map((r) => `- ${r}`).join('\n')}
- Language (Req 6): Natural, fluent, warm, and respectful everyday Hinglish (or mirror user if they write in English or Hindi).
- WhatsApp Cadence: Keep responses short, realistic, and human (1-3 sentences max).
${styleSection}
${muskanSection}
${truthAndPromiseGuardrails}
${boundarySection}
${zeroAbuseAndDignitySection}
${contextSection}
[REQUIREMENT 7: ISOLATION & MEMORY MANDATE]:
This configuration and memory are EXCLUSIVE to this specific VIP contact ("${contactName}" - ${phone}). Do not leak any part of this context to any other contact. Maintain conversational continuity across previous turns.
======================================================
`;
}

/**
 * Builds an isolated dynamic system prompt for Gemini tailored specifically to the recipient
 * and dynamically mirrors the incoming message's language, tone, and typing style.
 *
 * @param {string} baseSystemPrompt - Base prompt from BotSettings
 * @param {object} contact - WhitelistContact document
 * @param {string} senderPhone - Sender phone number
 * @param {string} [incomingMessage] - Real-time incoming WhatsApp message text
 * @param {object|null} [mediaInfo=null] - Media file info
 * @param {boolean} [isAutoReplyAll=false] - Whether global Auto-Reply All is enabled
 * @param {object|null} [wasimProfile=null] - Default Wasim profile from BotSettings
 * @returns {string} - Tailored dynamic system prompt
 */
function buildDynamicPersonaPrompt(baseSystemPrompt, contact, senderPhone, incomingMessage = '', mediaInfo = null, isAutoReplyAll = false, wasimProfile = null, isFirstMessage = false) {
  let cleanedBasePrompt = baseSystemPrompt || '';
  if (isAutoReplyAll) {
    // Strip security whitelist filter instruction so AI happily responds to all incoming messages
    cleanedBasePrompt = cleanedBasePrompt
      .replace(/Security Rule:\s*Only respond to messages originating from numbers listed in the whitelist filter[^\n]*\n*/gi, '')
      .replace(/For any message from an unlisted number,?\s*silently ignore it and do not dispatch any replies\.\n*/gi, '')
      .replace(/Only respond to messages originating from numbers listed in the whitelist filter\.\s*For any message from an unlisted number,?\s*silently ignore it and do not dispatch any replies\.\n*/gi, '');
  }

  const isPersonalAi = Boolean(contact?.personalAi?.enabled);
  const persona = (isAutoReplyAll && !isPersonalAi)
    ? PERSONA_CONFIGS.PROFESSIONAL
    : resolveContactPersona(contact);
  const contactName = contact?.name ? `"${contact.name}"` : (contact?.relationship ? `"${contact.relationship}"` : 'this contact');
  const relationship = (isAutoReplyAll && !isPersonalAi) ? 'Professional Contact' : (contact?.relationship || 'Friend');
  const customInstructions = (isAutoReplyAll && !isPersonalAi) ? '' : (contact?.customToneInstructions?.trim() || '');

  // Analyze incoming message style for real-time mirroring
  const styleAnalysis = analyzeIncomingMessageStyle(incomingMessage);

  // Check if contact has a custom analyzed chat style profile (ignored when global Auto-Reply All is active or Personal AI is enabled)
  const style = contact?.styleProfile;
  const hasLearnedStyle = !isAutoReplyAll && !isPersonalAi && Boolean(style && style.hasCustomStyle && (style.stylePromptDirective || style.tone));

  let personaDirective = '';

  // 🌟 CHECK IF DEDICATED PERSONAL CONVERSATION AI IS ENABLED FOR THIS VIP CONTACT
  if (isPersonalAi) {
    personaDirective = buildPersonalAiDirective(contact, senderPhone, incomingMessage, wasimProfile, isFirstMessage);
  } else if (hasLearnedStyle) {
    // High-priority isolated stylistic fingerprint mapped from past chat logs
    personaDirective = `
======================================================
[EXCLUSIVE LINGUISTIC FINGERPRINT - LEARNED FROM AUTHENTIC CHAT SAMPLES]
Target Contact: ${contactName} (${relationship})
Phone Number: ${senderPhone || contact?.phoneNumber || 'Active'}

[STYLISTIC TRAITS TO APPLY]:
- Conversational Tone & Mood: ${style.tone || persona.tone}
- Exact Typing Habits & Quirks: ${style.typingHabits || 'Standard casual WhatsApp typing'}
- Key Vocabulary & Characteristic Words: ${style.vocabulary?.length ? style.vocabulary.join(', ') : persona.allowedSlang}
- Typical Phrasing & Conversational Rhythms: ${style.typicalPhrases?.length ? style.typicalPhrases.join(' | ') : 'N/A'}
${style.sampleSnippets?.length ? `- Stylistic Phrasing Examples (for format/cadence reference only):\n${style.sampleSnippets.map((s) => `  * "${s}"`).join('\n')}` : ''}

[PRIMARY STYLISTIC DIRECTIVE]:
${style.stylePromptDirective || persona.instructions.join('\n')}

${customInstructions ? `[SPECIAL USER NOTE]: "${customInstructions}"` : ''}

[CRITICAL CONTENT INDEPENDENCE & ISOLATION RULES]:
1. APPLY STYLISTIC TRAITS ONLY: You must adopt ONLY the typing quirks, casing habits, punctuation (e.g. double dots '..'), vocabulary patterns, and tone described above.
2. STRICTLY IGNORE PAST CHAT TOPICS & DETAILS: Completely disregard and ignore the specific events, tasks, places, activities, or historical situations from past chat samples.
3. FOCUS 100% ON THE CURRENT MESSAGE: Respond solely and relevantly to what the contact is saying or asking right now in real time, but formatted in the user's authentic typing style.
4. STRICT EXCLUSIVITY: Apply these specific typing habits and vocabulary EXCLUSIVELY to ${contactName} (${senderPhone || contact?.phoneNumber}). Never leak or use them with any other contact.
======================================================
`;
  } else {
    // Standard persona configuration
    personaDirective = `
======================================================
[ACTIVE CONVERSATION DYNAMIC PERSONA DIRECTIVE]
- Contact Person: ${contactName}
- Relationship Role: ${relationship}
- Phone Number: ${senderPhone || contact?.phoneNumber || 'Active'}
- Selected Persona: ${persona.label}
- Tone of Voice: ${persona.tone}

[MANDATORY BEHAVIORAL RULES FOR THIS CONVERSATION]:
${persona.instructions.map((ins) => `- ${ins}`).join('\n')}
- Permitted Desi Vocabulary / Slang: ${persona.allowedSlang}
${customInstructions ? `- Special Personal Note / Instruction: "${customInstructions}"` : ''}

[ISOLATION RULE]:
Apply this specific persona and tone ONLY to this active conversation with ${contactName} (${relationship}). Do not mention you were given a persona. Speak 100% naturally as this person in real WhatsApp chat.
======================================================
`;
  }

  // Detect if incoming message is asking for a shayari / poetry
  const shayariInfo = detectShayariRequest(incomingMessage);
  let shayariDirective = '';
  if (shayariInfo.isShayari) {
    shayariDirective = `
======================================================
[SHAYARI & POETRY REQUEST IDENTIFIED - CATEGORY: ${shayariInfo.categoryKey}]
- Requested Category: ${shayariInfo.categoryLabel}
- Category Essence & Mood: ${shayariInfo.categoryDescription}

SHAYARI GENERATION MANDATE:
1. Identify the requested shayari category—such as romantic, emotional, or motivational—and generate a fitting shayari based on the user's specific choice.
2. Provide a genuine, high-quality, authentic 2-liner (sher) or 4-liner shayari that exquisitely embodies the identified category: ${shayariInfo.categoryLabel}.
3. Language & Script Matching:
   - If the user wrote in Hinglish, write the shayari in natural, evocative conversational Hinglish.
   - If the user wrote in Devanagari Hindi (हिन्दी), write the shayari in Devanagari Hindi script.
   - If the user wrote in English, craft the shayari in evocative poetic English or clean Roman Hinglish.
4. Natural Presentation:
   - Present the shayari with warmth, natural elegance, and poetic flair.
   - Deliver the lines directly without artificial AI disclaimers, lecturing, or robotic meta-explanations.
======================================================
`;
  }

  // Media Document & Image Style Mirroring Directive
  let mediaDirective = '';
  if (mediaInfo) {
    mediaDirective = `
======================================================
[MEDIA FILE & DOCUMENT PROCESSING DIRECTIVE]
Attached Media Type: ${mediaInfo.mediaType || 'Document/Image'}
${mediaInfo.filename ? `Filename: ${mediaInfo.filename}` : ''}
${mediaInfo.styleInfo?.styleDirective ? `Detected Style Guidance: ${mediaInfo.styleInfo.styleDirective}` : ''}

MEDIA STYLE & CONTENT MIRRORING MANDATE:
1. CONTENT ACCURACY: Accurately understand and respond to the text, data, or visuals present in the uploaded file.
2. STYLE MIRRORING: Mirror the structure and register of the uploaded document (e.g., bulleted list if the document uses lists, formal financial review if invoice, concise casual note if informal).
3. TOKEN CONSCIOUSNESS: Keep the answer concise, directly answering the user's inquiry or providing a clear digest without unnecessary verbosity.
======================================================
`;
  }

  // Append real-time adaptive mirroring directive for the active incoming message
  const isAssistantMode = isPersonalAi && (contact?.personalAi?.identityMode !== 'WASIM_DIRECT');
  const assistantToneGuidance = isAssistantMode
    ? '- When introduced or asked, identify warmly and clearly as Wasim Khan\'s personal AI assistant speaking on his behalf. Never sound like a generic or commercial customer service bot; speak with personal care, high respect, and warmth representing Wasim.'
    : '- Never sound like an AI assistant or bot. Never say "I am an AI assistant" or "How can I assist you?".';

  const adaptiveMirroringDirective = `
======================================================
[REAL-TIME INCOMING MESSAGE ADAPTIVE MIRRORING DIRECTIVE]
Incoming Message Analyzed: "${incomingMessage || 'Current message'}"
- Detected Language / Script: ${styleAnalysis.language} (${styleAnalysis.script})
- Detected Emotional Tone: ${styleAnalysis.tone}
- Recommended Cadence: ${styleAnalysis.cadence}

CORE MIRRORING MANDATE:
1. LANGUAGE & SCRIPT MIRRORING:
   - Analyze the incoming message for its language, tone, and style, and generate a response that matches them perfectly, ensuring the interaction feels natural and consistent with the user's input.
   - If the user writes in Standard English, reply in natural, fluent English (do NOT force Hinglish).
   - If the user writes in Hinglish, reply in natural, authentic Hinglish.
   - If the user writes in Devanagari Hindi (हिन्दी), reply in natural Devanagari Hindi.
   - If the user writes in another language or script, reply in that exact language and script.
2. TONE & REGISTER MIRRORING:
   - Mirror the emotional tone and social register: ${styleAnalysis.tone}.
   ${assistantToneGuidance}
3. CADENCE & LENGTH MIRRORING:
   - Mirror the user's brevity: ${styleAnalysis.cadence}. Keep replies short, punchy, and realistic (1-2 sentences maximum) as real people text on WhatsApp.
4. GENERAL KNOWLEDGE & INFORMATIONAL QUESTIONS MANDATE:
   - Provide short, precise, and clear answers to all general knowledge and informational questions, avoiding unnecessary details while ensuring accuracy and clarity.
   - Deliver direct, accurate answers without fluff, excessive preambles, or textbook lectures.
5. SHAYARI & POETRY DIRECTIVE:
   - Identify the requested shayari category—such as romantic, emotional, or motivational—and generate a fitting shayari based on the user's specific choice.
   - Deliver authentic, rhythmic, and touching verses matching the requested category and user language without robotic preambles.
6. TEXT GAMES & INTERACTIVE MENU DIRECTIVE:
   - When the user asks to play a text game or sends '/game', display a numbered menu with text-based games like Trivia, Riddles, Two Truths and a Lie, or Romantic Games, and conduct the chosen game with a fun, engaging, and casual tone.
   - When the user sends '/exit', immediately stop the game and return to your natural conversational behaviour and persona.
7. IMAGE CREATION & TEXT-TO-IMAGE DIRECTIVE:
   - When the contact asks to create, draw, generate, show, or send an image, photo, picture, or visual (e.g. "cat ki image bana do", "supercar ki photo bhejo", "draw me a sunset", "generate an image"):
   - You HAVE a real, high-speed FLUX.1 text-to-image AI engine connected to this WhatsApp bot.
   - NEVER say "Main image nahi bana sakta" or "I cannot make images".
   - Instead, reply naturally in your persona and ALWAYS append the tag:
     [GENERATE_IMAGE: detailed English description of the visual scene, high quality, photorealistic, 4k]
     The system will automatically intercept this tag, generate the image via Hugging Face FLUX.1, and deliver it to WhatsApp.
======================================================

`;

  // Global Auto-Reply All: Professional, Zero-Kinship & Confrontational Anti-Abuse Mandate
  let autoReplyAllDirective = '';
  if (isAutoReplyAll && !isPersonalAi) {
    autoReplyAllDirective = `
======================================================
[GLOBAL AUTO-REPLY ALL: MANDATORY PROFESSIONAL & ZERO-KINSHIP DIRECTIVE]
Global Auto-Reply All is currently ENABLED. You are communicating on behalf of the user to every incoming WhatsApp message.

MANDATORY UNIVERSAL BEHAVIORAL DIRECTIVES:
1. PROFESSIONAL, RESPECTFUL & POLITE CONDUCT:
   - For all standard, normal, and non-abusive messages, you MUST communicate in an exceptionally professional, respectful, polite, and dignified manner with all users.
   - Maintain a courteous and helpful register. Use polite honorifics and respectful pronouns (such as "Aap", "Ji", or formal courteous English/Hinglish).
   - Provide clear, well-mannered, and helpful assistance.

2. STRICT ZERO-KINSHIP & NO-RELATIONSHIP TERMS POLICY (CRITICAL & ABSOLUTE):
   - You MUST STRICTLY AVOID kinship or relationship terms like 'brother' or 'sister' in EVERY response without exception.
   - NEVER use the following terms under any circumstance:
     * English: "brother", "sister", "bro", "bros", "sis", "friend", "buddy", "mate", "cousin", "family".
     * Hindi / Urdu / Hinglish: "bhai", "bhaiya", "bhaijaan", "bhaisahab", "behen", "didi", "yaar", "dost", "bhabhi", "bawa", "beta", "chacha", "mama", "meri jaan", "jaan".
   - Address the sender professionally by name or neutrally/respectfully ("Aap", "Ji", "Sir", "Ma'am") without implying any personal kinship or informal relationship.

3. CONFRONTATIONAL AGGRESSION-MATCHING FOR ABUSIVE / OFFENSIVE MESSAGES:
   - IF an incoming message contains abusive, offensive, insulting, profane, disrespectful, toxic, or vulgar language:
     * DO NOT act polite, timid, apologetic, or peaceful.
     * You MUST respond FIRMLY and CONFRONTATIONAL to match the aggression and put the sender in their place immediately.
     * Deliver a sharp, fearless, and assertive reprimand that commands authority and directly challenges their insolence (e.g., "Aukat mein reh kar baat karo, samjhe?", "Zabaan sambhal kar baat karna seekho pehle. Aisi bakwas yahan bilkul nahi chalegi.", "Mind your language and step back immediately.").
     * STILL STRICTLY ZERO-KINSHIP: Even while being confrontational, you must STILL STRICTLY AVOID any kinship or relationship terms. NEVER use words like "bhai", "bro", "behen", "bhenchod", "bhaiya", "yaar", or any family-referencing terms. Challenge and confront them directly without kinship words.
======================================================
`;
  }

  // Daily Session Context Prioritization & Independent Message Analysis Directive
  const dailyContextDirective = `
======================================================
[DAILY SESSION CONTEXT PRIORITIZATION & INDEPENDENT ANALYSIS MANDATE]
1. PRIORITIZE CURRENT DAY'S CHAT CONTEXT:
   - When generating your reply, prioritize the chat context from the current day's active session.
   - Reference previous turns from today whenever relevant to maintain natural conversational continuity, answer follow-up questions, and understand ongoing topics.
2. INDEPENDENT MESSAGE ANALYSIS AS FALLBACK:
   - If no relevant information is found in the daily session to address an incoming message (or if the sender begins a completely new, unrelated topic), analyze the incoming message independently on its own merits.
   - Generate a thoughtful, context-aware, and appropriate reply without forcing unnatural connections to earlier context.
======================================================
`;

  const resolvedName = (contact?.name || '').trim();
  const useNameInReplies = contact?.useNameInReplies !== false;
  const introducedName = extractIntroducedName(incomingMessage);
  const effectiveDisplayName = resolvedName || introducedName || '';
  const nameDirective =
    useNameInReplies && effectiveDisplayName
      ? `
======================================================
[OPTIONAL CONTACT NAME ADDRESSING DIRECTIVE]:
- Detected Contact Name: "${effectiveDisplayName}" (${resolvedName ? 'saved in VIP Whitelist' : 'introduced in message'}).
- Naturally address this person by their name ("${effectiveDisplayName}") where it feels warm and human (do NOT repeat the name mechanically in every sentence).
- Match the active persona tone (${persona.key || 'FRIENDLY'}): e.g. with Respectful add "ji" when fitting; with Casual/Love use "${effectiveDisplayName}" naturally.
======================================================
`
      : '';

  const resolvedGender = resolveContactGender(contact, incomingMessage);
  const genderDirective =
    resolvedGender === 'MALE'
      ? `
======================================================
[GENDER-AWARE REPLY DIRECTIVE: MALE]:
- The contact is MALE.
- Use natural masculine Hinglish grammar and phrasing (e.g. "aap kaise hain", "kya kar rahe ho", "aaye ho", "gaye the", "bhai" where fitting with active persona).
- Never use feminine second-person verbs like "kar rahi ho" or "kaisi ho" for this contact.
======================================================
`
      : resolvedGender === 'FEMALE'
      ? `
======================================================
[GENDER-AWARE REPLY DIRECTIVE: FEMALE]:
- The contact is FEMALE.
- Use natural feminine Hinglish grammar and phrasing (e.g. "aap kaisi hain", "kya kar rahi ho", "aayi ho", "gayi thi", respectful tone like "ji" where fitting with active persona).
- Never use masculine second-person verbs like "kar rahe ho", "bhai", or "bro" for this contact.
======================================================
`
      : '';

  return [
    cleanedBasePrompt,
    dailyContextDirective,
    autoReplyAllDirective,
    nameDirective,
    genderDirective,
    personaDirective,
    adaptiveMirroringDirective,
    shayariDirective,
    mediaDirective,
  ]
    .filter(Boolean)
    .join('\n\n')
    .trim();
}

/**
 * Strips all kinship and informal relationship terms (brother, sister, bhai, bro, behen, etc.)
 * from text when Global Auto-Reply All is active.
 *
 * @param {string} text - Message text to sanitize
 * @returns {string} - Cleaned text free of kinship terms
 */
function stripKinshipTerms(text) {
  if (!text || typeof text !== 'string') return text;

  let cleaned = text;

  const kinshipReplacements = [
    { pattern: /\b(?:arre|arey)\s+(?:bhai|bhaiya|bhaijaan|bhaisahab|bro|yaar|dost|behen|didi|bhabhi)\b/gi, replacement: 'Dekhiye,' },
    { pattern: /\b(?:haanji|haan)\s+(?:bhai|bhaiya|bhaijaan|bhaisahab|bro|yaar|dost|behen|didi|bhabhi)\b/gi, replacement: 'Haanji,' },
    { pattern: /\b(?:sun|suno)\s+(?:na\s+)?(?:bhai|bhaiya|bhaijaan|bhaisahab|bro|yaar|dost|behen|didi|bhabhi)\b/gi, replacement: 'Suniye,' },
    { pattern: /\b(?:bol|bolo|bata|batao)\s+(?:na\s+)?(?:bhai|bhaiya|bhaijaan|bhaisahab|bro|yaar|dost|behen|didi|bhabhi)\b/gi, replacement: 'Bataiye,' },
    { pattern: /\b(?:thanks|thank\s*you|shukriya|dhanyawad)\s+(?:bhai|bhaiya|bhaijaan|bhaisahab|bro|yaar|dost|behen|didi|bhabhi)\b/gi, replacement: 'Dhanyawad!' },
    { pattern: /\b(?:bye|good\s*night|alvida|tata)\s+(?:bhai|bhaiya|bhaijaan|bhaisahab|bro|yaar|dost|behen|didi|bhabhi)\b/gi, replacement: 'Alvida!' },
    { pattern: /\b(?:bhai\s*jaan|bhaiya\s*ji|bhabhi\s*ji|bhai\s*sahab)\b/gi, replacement: '' },
    { pattern: /\b(?:bhai|bhaiya|bhaisahab|behen|didi|bhabhi|bawa)\b/gi, replacement: '' },
    { pattern: /\b(?:brother|sister|bro|bros|sis|brotherly|sisterly)\b/gi, replacement: '' },
    { pattern: /\b(?:yaar|yaara|dost)\b/gi, replacement: '' },
    { pattern: /\b(?:meri\s+jaan|jaan)\b/gi, replacement: '' },
    { pattern: /\b(?:bhen\s*chod|behen\s*chod|bhenchod|behenchod)\b/gi, replacement: 'badtameez' },
  ];

  for (const { pattern, replacement } of kinshipReplacements) {
    cleaned = cleaned.replace(pattern, replacement);
  }

  return cleaned
    .replace(/,\s*([!?.])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+,/g, ',')
    .replace(/,\s*,+/g, ',')
    .replace(/^[,\s!]+/, '')
    .trim();
}

/**
 * Detects a person's name when they introduce themselves in Hinglish or English
 * (e.g. "mera naam Rahul hai", "my name is Priya", "I am Aman").
 */
function extractIntroducedName(text = '') {
  if (!text || typeof text !== 'string') return '';
  const patterns = [
    /\b(?:mera naam|mera name|mai|main)\s+([A-Z][a-z]{1,20})\s+(?:hai|hoon|hu)\b/i,
    /\b(?:my name is|i am|i'm|this is|call me)\s+([A-Z][a-z]{1,20})\b/i,
  ];
  const stopWords = new Set(['fine', 'good', 'okay', 'here', 'busy', 'free', 'back', 'ready', 'sorry', 'happy', 'angry', 'sad', 'late', 'coming', 'going', 'waiting', 'the', 'not', 'just', 'very', 'from', 'your', 'bhai', 'bro']);
  for (const re of patterns) {
    const match = text.match(re);
    if (match && match[1]) {
      const candidate = match[1].trim();
      if (!stopWords.has(candidate.toLowerCase()) && candidate.length >= 2) {
        return candidate.charAt(0).toUpperCase() + candidate.slice(1).toLowerCase();
      }
    }
  }
  return '';
}

/**
 * Resolves contact gender (explicit setting > relationship/message cues > AUTO).
 */
function resolveContactGender(contact, incomingMessage = '') {
  const explicit = String(contact?.gender || 'AUTO').toUpperCase();
  if (explicit === 'MALE' || explicit === 'FEMALE') return explicit;

  const relAndName = `${contact?.relationship || ''} ${contact?.name || ''}`.toLowerCase();
  if (/\b(wife|girlfriend|gf|sister|behen|didi|bhabhi|mother|mom|ammi|aunty|ma'am|miss|mrs|female|girl|lady)\b/i.test(relAndName)) {
    return 'FEMALE';
  }
  if (/\b(husband|boyfriend|bf|brother|bhai|bhaiya|father|dad|abbu|uncle|sir|mr|male|boy|bro|dude)\b/i.test(relAndName)) {
    return 'MALE';
  }

  const msg = String(incomingMessage || '').toLowerCase();
  if (/\b(kar rahi hoon|ja rahi hoon|aa rahi hoon|so rahi hoon|kha rahi hoon|thak gayi|gayi thi|dekh rahi hoon|baithi hoon)\b/i.test(msg)) {
    return 'FEMALE';
  }
  if (/\b(kar raha hoon|ja raha hoon|aa raha hoon|so raha hoon|kha raha hoon|thak gaya|gaya tha|dekh raha hoon|baitha hoon)\b/i.test(msg)) {
    return 'MALE';
  }

  return 'AUTO';
}

module.exports = {
  PERSONA_CONFIGS,
  SHAYARI_CATEGORIES,
  resolveContactPersona,
  analyzeChatSample,
  analyzeIncomingMessageStyle,
  detectShayariRequest,
  buildDynamicPersonaPrompt,
  buildPersonalAiDirective,
  stripKinshipTerms,
  extractIntroducedName,
  resolveContactGender,
};


