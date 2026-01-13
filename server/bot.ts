import TelegramBot from 'node-telegram-bot-api';
import OpenAI from 'openai';
import { storage } from './storage';

const token = process.env.TELEGRAM_TOKEN;
const adminId = process.env.ADMIN_TELEGRAM_ID;

if (!token) {
  console.error("TELEGRAM_TOKEN is missing! Please provide it as a secret.");
  process.exit(1);
}

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const bot = new TelegramBot(token, { polling: true });

// Admin rejimini saqlash uchun (oddiy in-memory, bazaga ham qo'shish mumkin)
const adminModes = new Map<number, boolean>(); 

console.log("Bot is starting with User/Admin modes...");

bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  const text = msg.text;

  if (!text) return;

  const isAdmin = userId?.toString() === adminId;

  // Buyruqlarni tekshirish
  if (text === '/admin') {
    if (isAdmin) {
      adminModes.set(chatId, true);
      const opts = {
        reply_markup: {
          keyboard: [[{ text: "Foydalanuvchi rejimiga o'tish" }]],
          resize_keyboard: true
        }
      };
      await bot.sendMessage(chatId, "Admin rejimiga xush kelibsiz. Endi siz bot parametrlarini boshqarishingiz mumkin.", opts);
    } else {
      await bot.sendMessage(chatId, "Kechirasiz, sizda adminlik huquqi yo'q.");
    }
    return;
  }

  if (text === "Foydalanuvchi rejimiga o'tish" && isAdmin) {
    adminModes.set(chatId, false);
    await bot.sendMessage(chatId, "Foydalanuvchi rejimiga qaytdingiz.", {
      reply_markup: { remove_keyboard: true }
    });
    return;
  }

  // Log message
  await storage.createChatLog({
    chatId: chatId.toString(),
    role: 'user',
    content: text
  });

  // Admin rejimida bo'lsa
  if (isAdmin && adminModes.get(chatId)) {
    await bot.sendMessage(chatId, "Admin buyrug'i qabul qilindi (Hozircha faqat rejimlar ishlaydi).");
    return;
  }

  // Oddiy foydalanuvchi rejimi (AI bilan suhbat)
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

    await storage.createChatLog({
      chatId: chatId.toString(),
      role: 'assistant',
      content: reply
    });

  } catch (error: any) {
    console.error("AI Error:", error);
    await bot.sendMessage(chatId, "Hozirda xizmatda vaqtincha uzilish bor.");
  }
});

bot.on('polling_error', (err) => console.error("Telegram Polling Error:", err));

export default bot;
