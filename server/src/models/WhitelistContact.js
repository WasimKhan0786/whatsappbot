const mongoose = require('mongoose');

const whitelistContactSchema = new mongoose.Schema({
  phoneNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  relationship: {
    type: String,
    required: true,
    trim: true,
    default: 'Friend',
  },
  name: {
    type: String,
    trim: true,
    default: '',
  },
  persona: {
    type: String,
    enum: ['AUTO', 'LOVE', 'RESPECTFUL', 'ANGRY', 'CASUAL', 'CASUAL_SLANG', 'ROMANTIC', 'FRIENDLY', 'EMOTIONAL', 'PROFESSIONAL', 'CUSTOM'],
    default: 'AUTO',
    index: true,
  },
  autoReplyEnabled: {
    type: Boolean,
    default: true,
    index: true,
  },
  useNameInReplies: {
    type: Boolean,
    default: true,
  },
  gender: {
    type: String,
    enum: ['AUTO', 'MALE', 'FEMALE'],
    default: 'AUTO',
  },
  customToneInstructions: {
    type: String,
    trim: true,
    default: '',
  },
  notes: {
    type: String,
    trim: true,
    default: '',
  },
  // Uploaded/pasted chat sample log
  rawChatSample: {
    type: String,
    default: '',
  },
  // Stylistic traits extracted via AI analysis of the chat samples
  styleProfile: {
    hasCustomStyle: {
      type: Boolean,
      default: false,
    },
    analyzedAt: {
      type: Date,
      default: null,
    },
    tone: {
      type: String,
      default: '',
    },
    vocabulary: {
      type: [String],
      default: [],
    },
    typingHabits: {
      type: String,
      default: '',
    },
    typicalPhrases: {
      type: [String],
      default: [],
    },
    sampleSnippets: {
      type: [String],
      default: [],
    },
    stylePromptDirective: {
      type: String,
      default: '',
    },
  },
  // CRM Lead Tagging & Sentiment Analysis fields
  crmTag: {
    type: String,
    enum: ['HOT_LEAD', 'HIGH_PRIORITY', 'SUPPORT_COMPLAINT', 'COLD_LEAD', 'NEUTRAL'],
    default: 'NEUTRAL',
    index: true,
  },
  sentimentScore: {
    type: String,
    enum: ['HAPPY', 'INTERESTED', 'NEUTRAL', 'FRUSTRATED'],
    default: 'NEUTRAL',
  },
  intentSummary: {
    type: String,
    default: '',
    trim: true,
  },
  crmUpdatedAt: {
    type: Date,
    default: null,
  },
  // Max Message Limit & Auto-Cap Controller
  maxMessageLimit: {
    type: Number,
    default: 0, // 0 = Inherit global setting or unlimited
  },
  messagesSentCount: {
    type: Number,
    default: 0,
  },
  isCapReached: {
    type: Boolean,
    default: false,
    index: true,
  },
  isFarewellSent: {
    type: Boolean,
    default: false,
  },
  capReachedAt: {
    type: Date,
    default: null,
  },
  customClosingMessage: {
    type: String,
    default: '',
    trim: true,
  },
  // Personal Conversation AI Configuration
  personalAi: {
    enabled: {
      type: Boolean,
      default: false,
      index: true,
    },
    // Requirement 10: Clearly identify itself as Wasim's AI assistant, never impersonate Wasim
    identityMode: {
      type: String,
      enum: ['WASIM_ASSISTANT', 'WASIM_DIRECT'],
      default: 'WASIM_ASSISTANT',
    },
    memoryEnabled: {
      type: Boolean,
      default: true,
    },
    personality: {
      type: String,
      enum: ['LOVE', 'RESPECTFUL', 'ANGRY', 'CASUAL', 'NATURAL_WASIM', 'RESPECTFUL_FAMILY', 'DEEP_AFFECTIONATE', 'CALM_MATURE', 'CUSTOM'],
      default: 'RESPECTFUL',
    },
    customPersonality: {
      type: String,
      default: '',
      trim: true,
    },
    conversationContext: {
      type: String,
      default: '',
      trim: true,
    },
    muskanFamilyMode: {
      enabled: {
        type: Boolean,
        default: false,
      },
      // Requirement 1 & 8: Understand who Muskan is and her relationship history with Wasim
      whoIsMuskan: {
        type: String,
        default: '',
        trim: true,
      },
      relationshipHistory: {
        type: String,
        default: '',
        trim: true,
      },
      familyRole: {
        type: String,
        enum: ['MUSKAN', 'MUSKAN_BROTHER', 'MUSKAN_FAMILY', 'MUTUAL_FRIEND', 'OTHER'],
        default: 'MUSKAN',
      },
      // Requirement 4: Why Wasim wants to communicate with Muskan's brother and family
      brotherCommunicationReason: {
        type: String,
        default: '',
        trim: true,
      },
      contextNotes: {
        type: String,
        default: '',
        trim: true,
      },
    },
    wasimContext: {
      // Requirement 3: Career background and current situation
      careerSituation: {
        type: String,
        default: '',
        trim: true,
      },
      // Requirement 3: Education background
      educationBackground: {
        type: String,
        default: '',
        trim: true,
      },
      // Requirement 2: Genuine feelings, intentions and personal circumstances
      intentionsAndFeelings: {
        type: String,
        default: '',
        trim: true,
      },
      // Requirement 2: Personal background & family values
      personalBackground: {
        type: String,
        default: '',
        trim: true,
      },
      // Requirement 4: Why Wasim wants to communicate with family
      communicationReason: {
        type: String,
        default: '',
        trim: true,
      },
    },
    customInstructions: {
      type: String,
      default: '',
      trim: true,
    },
    knowledgeBase: {
      type: String,
      default: '',
      trim: true,
    },
    manualTakeover: {
      type: Boolean,
      default: false,
      index: true,
    },
    takeoverReason: {
      type: String,
      default: '',
      trim: true,
    },
    takeoverAt: {
      type: Date,
      default: null,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('WhitelistContact', whitelistContactSchema);
