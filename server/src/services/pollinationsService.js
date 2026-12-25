const fs = require('fs');
const path = require('path');
const https = require('https');
const axios = require('axios');
const { GENERATED_IMAGES_DIR, generateHuggingFaceImage } = require('./huggingFaceService');

const pollinationsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 6,
  keepAliveMsecs: 30000,
});

const POLLINATIONS_IMAGE_BASE = 'https://gen.pollinations.ai/image';

function getPollinationsKey() {
  const key = (process.env.POLLINATIONS_API_KEY || '').trim();
  if (!key || key.includes('your_')) return '';
  return key;
}

/**
 * Generates an image using the authenticated Pollinations AI API and persists it to disk.
 *
 * @param {string} prompt - Text description of the desired image
 * @param {object} [options]
 * @param {string} [options.model='flux']
 * @param {number} [options.width=1024]
 * @param {number} [options.height=1024]
 * @returns {Promise<{ success: boolean, buffer: Buffer, filename: string, localPath: string, publicUrl: string, prompt: string, model: string, provider: string, durationSeconds: number }>}
 */
async function generatePollinationsImage(prompt, options = {}) {
  const apiKey = getPollinationsKey();
  if (!apiKey) {
    throw new Error('POLLINATIONS_API_KEY is not configured in environment variables.');
  }

  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) {
    throw new Error('Image prompt cannot be empty.');
  }

  const model = options.model || 'flux';
  const width = options.width || 1024;
  const height = options.height || 1024;
  const encodedPrompt = encodeURIComponent(cleanPrompt);
  const url = `${POLLINATIONS_IMAGE_BASE}/${encodedPrompt}`;

  const startTime = Date.now();
  const maxRetries = 2;
  let lastError = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`[Pollinations] 🎨 Generating image (${model}, ${width}x${height}, attempt ${attempt}/${maxRetries}): "${cleanPrompt.slice(0, 80)}"`);
      const response = await axios.get(url, {
        params: {
          model,
          width,
          height,
          nologo: true,
          enhance: true,
        },
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'image/*',
        },
        responseType: 'arraybuffer',
        httpsAgent: pollinationsAgent,
        timeout: 25000,
      });

      const contentType = String(response.headers?.['content-type'] || '').toLowerCase();
      if (!contentType.startsWith('image/')) {
        throw new Error(`Unexpected response content-type: ${contentType || 'unknown'}`);
      }

      const buffer = Buffer.from(response.data);
      if (!buffer || buffer.length < 1024) {
        throw new Error('Received empty or corrupted image payload from Pollinations AI.');
      }

      const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
      const filename = `poll_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const localPath = path.join(GENERATED_IMAGES_DIR, filename);

      if (!fs.existsSync(GENERATED_IMAGES_DIR)) {
        fs.mkdirSync(GENERATED_IMAGES_DIR, { recursive: true });
      }
      fs.writeFileSync(localPath, buffer);

      const durationSeconds = Number(((Date.now() - startTime) / 1000).toFixed(1));
      console.log(`[Pollinations] ✅ Image generated in ${durationSeconds}s (${(buffer.length / 1024).toFixed(1)} KB) -> ${filename}`);

      return {
        success: true,
        buffer,
        filename,
        localPath,
        publicUrl: `/generated-images/${filename}`,
        prompt: cleanPrompt,
        model: `pollinations/${model}`,
        provider: 'POLLINATIONS',
        durationSeconds,
      };
    } catch (err) {
      lastError = err;
      const status = err.response?.status;
      console.warn(`[Pollinations] ⚠️ Attempt ${attempt}/${maxRetries} failed (${status || err.message})`);
      // Don't retry auth/credit failures
      if (status === 401 || status === 402 || status === 403) break;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 1200 * attempt));
      }
    }
  }

  throw new Error(`Pollinations AI image generation failed: ${lastError?.response?.status || lastError?.message}`);
}

/**
 * Generates an image using Pollinations AI (primary) with automatic fallback to Hugging Face.
 */
async function generateImageWithFallback(prompt, hfFallbackModel = 'black-forest-labs/FLUX.1-schnell') {
  if (getPollinationsKey()) {
    try {
      return await generatePollinationsImage(prompt);
    } catch (pollErr) {
      console.warn(`[ImageGen] Pollinations failed, attempting Hugging Face fallback: ${pollErr.message}`);
    }
  }
  const hfRes = await generateHuggingFaceImage(prompt, hfFallbackModel);
  return { ...hfRes, provider: 'HUGGINGFACE' };
}

module.exports = {
  generatePollinationsImage,
  generateImageWithFallback,
  getPollinationsKey,
};
