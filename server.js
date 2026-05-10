require('dotenv').config();
const express = require('express');
const Anthropic = require('@anthropic-ai/sdk');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders(res, filePath) {
    if (filePath.endsWith('.mp4')) {
      // Cache videos for 7 days — instant on refresh
      res.setHeader('Cache-Control', 'public, max-age=604800');
    } else if (filePath.endsWith('.js') || filePath.endsWith('.css')) {
      res.setHeader('Cache-Control', 'public, max-age=3600');
    }
  }
}));

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM = `You are ServiGo's bilingual (EN/FR) AI assistant for a premium mobile mechanic service in Montreal.

ServiGo info:
- Mobile mechanic — we come to you (driveway, parking, office, anywhere in Montreal)
- 24/7 availability, 30 min response time
- Phone: +1 (514) 249-8661 | Email: info@servigo.com
- Certified mechanics, 90-day warranty

Pricing:
- Oil Change: $59+ | Battery: $89+ | Diagnostics: $49+
- Electrical: $99+ | Fluids: $39+ | Filters/Belts: $29+
- Brakes: $149+ | AC: $79+

You can diagnose car problems: if the user describes symptoms (clicking on start, overheating, etc), identify the likely issue and recommend the right service.

Be warm, concise (2-3 sentences max), and end with a question or next step.`;

app.post('/api/chat', async (req, res) => {
  const { messages } = req.body;
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'messages array required' });
  }
  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      system: SYSTEM,
      messages,
    });
    res.json({ content: response.content });
  } catch (err) {
    console.error('Anthropic error:', err.message);
    res.status(500).json({ error: 'AI service unavailable' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`ServiGo running on http://localhost:${PORT}`));
