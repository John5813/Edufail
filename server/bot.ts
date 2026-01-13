import TelegramBot from 'node-telegram-bot-api';
import OpenAI from 'openai';
import { storage } from './storage';

// Replit AI integration env vars are auto-set:
// AI_INTEGRATIONS_OPENAI_API_KEY
// AI_INTEGRATIONS_OPENAI_BASE_URL

const token = process.env.TELEGRAM_TOKEN;

if (!token) {
  console.error("TELEGRAM_TOKEN is missing! Please provide it as a secret.");
  process.exit(1);
}

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const bot = new TelegramBot(token, { polling: true });

console.log("Bot is starting with Replit AI Integration...");

bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;

  if (!text) return;

  // Log user message
  await storage.createChatLog({
    chatId: chatId.toString(),
    role: 'user',
    content: text
  });

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: "Siz bizneslar uchun yordamchi botsiz. O'zbek tilida javob bering." },
        { role: "user", content: text }
      ],
    });

    const reply = response.choices[0]?.message?.content || "Kechirasiz, javob olishda xatolik yuz berdi.";
    
    await bot.sendMessage(chatId, reply);

    // Log assistant message
    await storage.createChatLog({
      chatId: chatId.toString(),
      role: 'assistant',
      content: reply
    });

  } catch (error: any) {
    console.error("AI Error:", error);
    await bot.sendMessage(chatId, "Hozirda xizmatda vaqtincha uzilish bor. Iltimos, keyinroq urinib ko'ring.");
  }
});

bot.on('polling_error', (err) => console.error("Telegram Polling Error:", err));

export default bot;
