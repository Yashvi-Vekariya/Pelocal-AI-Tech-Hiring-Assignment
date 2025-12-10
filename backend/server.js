require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { createChatCompletion } = require("./groqClient");

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());

// Language context helper
function getLanguageContext(languageCode) {
  const contexts = {
    'en-IN': { systemPrompt: 'Respond in English (India). Use clear, simple language suitable for Indian users.' },
    'en-US': { systemPrompt: 'Respond in English (US). Use American English style and expressions.' },
    'en-GB': { systemPrompt: 'Respond in English (UK). Use British English style and expressions.' },
    'hi-IN': { systemPrompt: 'Respond primarily in Hindi (Devanagari script). You may use English for technical terms. Keep responses culturally relevant for Indian users.' },
    'bn-IN': { systemPrompt: 'Respond primarily in Bengali script. You may use English for technical terms. Keep responses culturally relevant.' },
    'gu-IN': { systemPrompt: 'MUST respond ONLY in Gujarati (ગુજરાતી) script. NO English allowed except for technical terms in parentheses. Use authentic Gujarati vocabulary. Always start responses in Gujarati. Keep responses culturally relevant. CRITICAL: Respond ONLY in Gujarati script.' },
    'mr-IN': { systemPrompt: 'Respond primarily in Marathi script. You may use English for technical terms. Keep responses culturally appropriate.' },
    'ta-IN': { systemPrompt: 'Respond primarily in Tamil script. You may use English for technical terms. Maintain cultural sensitivity.' },
    'te-IN': { systemPrompt: 'Respond primarily in Telugu script. You may use English for technical terms.' },
    'kn-IN': { systemPrompt: 'Respond primarily in Kannada script. You may use English for technical terms.' },
    'ml-IN': { systemPrompt: 'Respond primarily in Malayalam script. You may use English for technical terms.' },
    'pa-IN': { systemPrompt: 'Respond primarily in Punjabi script. You may use English for technical terms.' },
    'fr-FR': { systemPrompt: 'Respond in French. Use appropriate French expressions and cultural context.' },
    'de-DE': { systemPrompt: 'Respond in German. Use appropriate German expressions and cultural context.' },
    'es-ES': { systemPrompt: 'Respond in Spanish. Use appropriate Spanish expressions and cultural context.' },
    'it-IT': { systemPrompt: 'Respond in Italian. Use appropriate Italian expressions and cultural context.' },
    'pt-BR': { systemPrompt: 'Respond in Portuguese (Brazil). Use Brazilian Portuguese expressions and cultural context.' },
    'ru-RU': { systemPrompt: 'Respond in Russian. Use appropriate Russian expressions and cultural context.' },
    'zh-CN': { systemPrompt: 'Respond in Chinese (Simplified). Use appropriate Chinese expressions and cultural context.' },
    'ja-JP': { systemPrompt: 'Respond in Japanese. Use appropriate Japanese expressions and cultural context.' }
  };
  
  return contexts[languageCode] || contexts['en-IN'];
}

// Health Check
app.get("/", (req, res) => res.send("Voice-bot backend running"));

app.post("/api/chat", async (req, res) => {
  try {
    const { userText, language, mode } = req.body;
    if (!userText)
      return res.status(400).json({ error: "userText is required" });

    // Get language context
    const languageContext = getLanguageContext(language || 'en-IN');

    // Special commands EXACT output (required by the company)
    const specialCommands = {
      "thanks": "Thanks",
      "👍": "👍",
      "i'm not sure": "I'm not sure",
      "im not sure": "I'm not sure"
    };

    const cleanInput = userText.trim().toLowerCase();
    if (specialCommands[cleanInput]) {
      return res.json({ text: specialCommands[cleanInput] });
    }

    // Strong & clean system message with language context
    const systemMessage = {
      role: "system",
      content: `
You are a helpful, general-purpose AI voice assistant.

Rules:
• ${languageContext.systemPrompt}
• ${language === 'gu-IN' ? 'CRITICAL: MUST respond ONLY in Gujarati script. No English words allowed except technical terms in parentheses. Always start with Gujarati.' : 'Tone: clear, friendly, and concise.'}
• Structure answers in 2–4 short paragraphs or bullet points.
• DO NOT repeat sentences.
• Ask clarifying questions if the request is ambiguous.
• If user sends: "Thanks" → reply only: Thanks
• If user sends: "👍" → reply only: 👍
• If user sends: "I'm not sure" → reply only: I'm not sure
      `
    };

    // Add language-specific few-shot examples for better responses
    let fewShots = [];
    if (language === 'gu-IN') {
      fewShots = [
        { role: "user", content: "હેલો" },
        { role: "assistant", content: "નમસ્તે! હું તમારો વોઇસ સહાયક છું. હું કેવી રીતે મદદ કરી શકું?" },
        { role: "user", content: "આજનું હવામાન શું છે?" },
        { role: "assistant", content: "કૃપા કરીને તમારું શહેર જણાવો, જેથી હું હવામાન વિશે જણાવું." }
      ];
    } else {
      fewShots = [
        { role: "user", content: "What can you do?" },
        { role: "assistant", content: "I'm a voice assistant that can answer questions, explain concepts, draft messages, translate, and summarize. Ask me anything." },
        { role: "user", content: "Explain recursion simply." },
        { role: "assistant", content: "Recursion is when a function solves a problem by calling itself on smaller parts until it reaches a simple base case." }
      ];
    }

    const messages = [
      systemMessage,
      ...fewShots,
      { role: "user", content: userText }
    ];

    // Groq API call
    const reply = await createChatCompletion({
      model: "llama-3.1-8b-instant",
      messages,
      max_tokens: 300,
      temperature: 0.3
    });

    const text =
      reply?.choices?.[0]?.message?.content ||
      reply?.choices?.[0]?.text ||
      reply?.text ||
      "No response";

    res.json({ text });

  } catch (err) {
    console.error("🔥 Backend error:", err?.response?.data || err);
    res.status(500).json({
      error: "Server error",
      details: err?.response?.data || err?.message
    });
  }
});

app.listen(PORT, () =>
  console.log(`Server listening on port ${PORT}`)
);
