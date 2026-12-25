const mongoose = require('mongoose');

const apiKeyMetaSchema = new mongoose.Schema(
  {
    // Unique identifier: e.g. "GEMINI_API_KEY", "GROQ_KEYS:0", "TAVILY_API_KEY"
    keyId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    envKey: {
      type: String,
      required: true,
      trim: true,
    },
    poolIndex: {
      type: Number,
      default: null,
    },
    label: {
      type: String,
      default: '',
      trim: true,
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastStatus: {
      type: String,
      enum: ['VALID', 'INVALID', 'QUOTA_LIMIT', 'NETWORK_ERR', 'INACTIVE', 'UNCHECKED'],
      default: 'UNCHECKED',
    },
    lastHttpCode: {
      type: Number,
      default: null,
    },
    lastLatencyMs: {
      type: Number,
      default: null,
    },
    lastMessage: {
      type: String,
      default: '',
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('ApiKeyMeta', apiKeyMetaSchema);
