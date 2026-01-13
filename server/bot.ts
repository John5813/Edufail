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

const adminModes = new Map<number, boolean>();
const awaitingBusinessInfo = new Map<number, boolean>();

console.log("Bot is starting with Business Info capability...");

bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  const text = msg.text;

  if (!text) return;

  const isAdmin = userId?.toString() === adminId;

  // Admin buyruqlari
  if (text === '/admin') {
    if (isAdmin) {
      adminModes.set(chatId, true);
      const opts = {
        reply_markup: {
          keyboard: [
            [{ text: "Biznes ma'lumotlarini kiritish" }],
            [{ text: "Foydalanuvchi rejimiga o'tish" }]
          ],
          resize_keyboard: true
        }
      };
      await bot.sendMessage(chatId, "Admin rejimiga xush kelibsiz.", opts);
    } else {
      await bot.sendMessage(chatId, "Kechirasiz, sizda adminlik huquqi yo'q.");
    }
    return;
  }

  if (text === "Foydalanuvchi rejimiga o'tish" && isAdmin) {
    adminModes.set(chatId, false);
    awaitingBusinessInfo.delete(chatId);
    await bot.sendMessage(chatId, "Foydalanuvchi rejimiga qaytdingiz.", {
      reply_markup: { remove_keyboard: true }
    });
    return;
  }

  if (text === "Biznes ma'lumotlarini kiritish" && isAdmin) {
    awaitingBusinessInfo.set(chatId, true);
    await bot.sendMessage(chatId, "Iltimos, biznes ma'lumotlarini yuboring. Bu ma'lumotlar botning javoblariga asos bo'ladi.");
    return;
  }

  // Biznes ma'lumotlarini saqlash
  if (isAdmin && awaitingBusinessInfo.get(chatId)) {
    await storage.updateBusinessInfo(text);
    awaitingBusinessInfo.delete(chatId);
    await bot.sendMessage(chatId, "Biznes ma'lumotlari muvaffaqiyatli saqlandi.");
    return;
  }

  // Log message
  await storage.createChatLog({
    chatId: chatId.toString(),
    role: 'user',
    content: text
  });

  // Admin rejimida boshqa xabarlar
  if (isAdmin && adminModes.get(chatId)) {
    await bot.sendMessage(chatId, "Admin rejimi faol. Ma'lumot kiritish uchun tegishli tugmani bosing.");
    return;
  }

  // Foydalanuvchi rejimi (Biznes konteksti bilan AI)
  try {
    const businessData = await storage.getBusinessInfo();
    const context = businessData ? businessData.content : "Hozircha biznes haqida ma'lumot yo'q.";

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { 
          role: "system", 
          content: `Siz bizneslar uchun yordamchi botsiz. Faqat quyidagi biznes ma'lumotlari doirasida javob bering: "${context}". Agar savol ushbu ma'lumotlardan tashqari bo'lsa, "Keling ish mavzusidan chetlashmaymiz" deb javob bering va o'zbek tilida gapiring.` 
        },
        { role: "user", content: text }
      ],
    });

    const reply = response.choices[0]?.message?.content || "Kechirasiz, xatolik yuz berdi.";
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
