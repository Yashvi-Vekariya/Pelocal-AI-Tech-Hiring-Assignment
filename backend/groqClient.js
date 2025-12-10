// groqClient.js
const axios = require("axios");

const GROQ_API_KEY = process.env.GROQ_API_KEY;
if (!GROQ_API_KEY) {
  console.warn("⚠️ Warning: GROQ_API_KEY is missing!");
}

const instance = axios.create({
  baseURL: "https://api.groq.com/openai/v1",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${GROQ_API_KEY}`,
    "X-Groq-Region": "us-east-1",
    // Reduce chance of wsarecv aborted due to keep-alive sockets on some Windows setups
    Connection: "close"
  },
  timeout: 45000
});

async function createChatCompletion({
  model = "llama-3.1-8b-instant",   // 🔥 Correct model
  messages = [],
  max_tokens = 512,
  temperature = 0.2
}) {
  const body = {
    model,
    messages,
    max_tokens,       // 🔥 correct property (no max_output_tokens)
    temperature
  };

  const transientCodes = new Set([
    "ECONNRESET",
    "ETIMEDOUT",
    "EAI_AGAIN",
    "ECONNABORTED",
    "ENETRESET",
    "EPIPE"
  ]);

  let attempt = 0;
  let lastErr = null;
  const maxAttempts = 3;
  while (attempt < maxAttempts) {
    try {
      const res = await instance.post("/chat/completions", body, {
        headers: { Connection: "close" }
      });
      return res.data;
    } catch (err) {
      lastErr = err;
      const status = err?.response?.status;
      const code = err?.code;
      const retriable = status >= 500 || transientCodes.has(code);
      if (!retriable || attempt === maxAttempts - 1) break;
      // exponential backoff: 400ms, 800ms
      const delay = 400 * Math.pow(2, attempt);
      await new Promise(r => setTimeout(r, delay));
      attempt++;
    }
  }
  throw lastErr || new Error("Groq chat completion failed");
}

module.exports = { createChatCompletion };
