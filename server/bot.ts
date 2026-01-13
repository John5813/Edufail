import TelegramBot from 'node-telegram-bot-api';
import OpenAI from 'openai';
import { storage } from './storage';

const token = process.env.TELEGRAM_TOKEN;
const adminId = process.env.ADMIN_TELEGRAM_ID;

if (!token) {
  console.error("TELEGRAM_TOKEN is missing!");
  process.exit(1);
}

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const bot = new TelegramBot(token, { polling: true });

const adminModes = new Map<number, boolean>();
const awaitingBusinessInfo = new Map<number, 'append' | 'replace' | null>();
const awaitingTopUp = new Map<number, boolean>();

console.log("Bot is starting with Sales & Analytics capabilities...");

bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  const text = msg.text;

  if (!text) return;

  const isAdmin = userId?.toString() === adminId;

  // Handle Top-up Input
  if (isAdmin && awaitingTopUp.get(chatId)) {
    const amount = parseInt(text);
    if (!isNaN(amount) && amount > 0) {
      await storage.updateAdminBalance(amount);
      awaitingTopUp.delete(chatId);
      await bot.sendMessage(chatId, `Hisobingizga ${amount.toLocaleString()} so'm qo'shildi!`);
    } else {
      await bot.sendMessage(chatId, "Iltimos, faqat musbat raqam kiriting.");
    }
    return;
  }

  // Admin Commands
  if (text === '/admin') {
    if (isAdmin) {
      adminModes.set(chatId, true);
      const opts = {
        reply_markup: {
          keyboard: [
            [{ text: "📝 Ma'lumot kiritish" }, { text: "📊 Mijozlar tahlili" }],
            [{ text: "💳 Bot hisobi" }, { text: "👤 Foydalanuvchi rejimi" }]
          ],
          resize_keyboard: true
        }
      };
      await bot.sendMessage(chatId, "🛠 Admin panelga xush kelibsiz.", opts);
    } else {
      await bot.sendMessage(chatId, "⚠️ Kechirasiz, sizda adminlik huquqi yo'q.");
    }
    return;
  }

  if (text === "👤 Foydalanuvchi rejimi" && isAdmin) {
    adminModes.set(chatId, false);
    awaitingBusinessInfo.delete(chatId);
    await bot.sendMessage(chatId, "✅ Foydalanuvchi rejimiga qaytdingiz.", {
      reply_markup: { remove_keyboard: true }
    });
    return;
  }

  // Admin Balance
  if (text === "💳 Bot hisobi" && isAdmin) {
    const account = await storage.getAdminAccount();
    const opts = {
      reply_markup: {
        inline_keyboard: [
          [{ text: "💰 To'lov qilish", callback_data: "top_up" }]
        ]
      }
    };
    await bot.sendMessage(chatId, `💰 Sizning hisobingiz: ${account.balance.toLocaleString()} so'm\n📅 Kunlik to'lov: 25,000 so'm`, opts);
    return;
  }

  // Admin Customer Analytics
  if (text === "📊 Mijozlar tahlili" && isAdmin) {
    const allData = await storage.getAllCustomerData();
    if (allData.length === 0) {
      await bot.sendMessage(chatId, "Hozircha mijozlar haqida ma'lumot yo'q.");
      return;
    }

    const analysisPrompt = `Mijozlar ro'yxati asosida qisqa (3-4 ta punkt) tahlil bering. Faqat eng muhim muammolar va so'rovlarni yozing. 
    Ro'yxat: ${JSON.stringify(allData)}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: analysisPrompt }],
      });
      await bot.sendMessage(chatId, response.choices[0]?.message?.content || "Tahlil qilishda xatolik.");
    } catch (e) {
      await bot.sendMessage(chatId, "AI tahlilida xatolik yuz berdi.");
    }
    return;
  }

  if (text === "📝 Ma'lumot kiritish" && isAdmin) {
    const opts = {
      reply_markup: {
        keyboard: [
          [{ text: "➕ Yangi qo'shish" }, { text: "🔄 Almashtirish" }],
          [{ text: "⬅️ Orqaga" }]
        ],
        resize_keyboard: true
      }
    };
    await bot.sendMessage(chatId, "❓ Qanday usulda ma'lumot qo'shmoqchisiz?", opts);
    return;
  }

  if (text === "➕ Yangi qo'shish" && isAdmin) {
    awaitingBusinessInfo.set(chatId, 'append');
    await bot.sendMessage(chatId, "📥 Iltimos, qo'shiladigan yangi ma'lumotni yuboring.");
    return;
  }

  if (text === "🔄 Almashtirish" && isAdmin) {
    awaitingBusinessInfo.set(chatId, 'replace');
    await bot.sendMessage(chatId, "📥 Iltimos, butunlay yangi ma'lumotni yuboring.");
    return;
  }

  if (text === "⬅️ Orqaga" && isAdmin) {
    awaitingBusinessInfo.delete(chatId);
    const opts = {
      reply_markup: {
        keyboard: [
          [{ text: "📝 Ma'lumot kiritish" }, { text: "📊 Mijozlar tahlili" }],
          [{ text: "💳 Bot hisobi" }, { text: "👤 Foydalanuvchi rejimi" }]
        ],
        resize_keyboard: true
      }
    };
    await bot.sendMessage(chatId, "🏠 Asosiy admin menyusi.", opts);
    return;
  }

  // Save Business Info
  const currentAwaitingMode = awaitingBusinessInfo.get(chatId);
  if (isAdmin && currentAwaitingMode) {
    if (currentAwaitingMode === 'append') {
      const existingInfo = await storage.getBusinessInfo();
      const newContent = existingInfo ? `${existingInfo.content}\n${text}` : text;
      await storage.updateBusinessInfo(newContent);
      await bot.sendMessage(chatId, "Ma'lumot qo'shildi.");
    } else {
      await storage.updateBusinessInfo(text);
      await bot.sendMessage(chatId, "Ma'lumot yangilandi.");
    }
    awaitingBusinessInfo.delete(chatId);
    return;
  }

  // User Mode (Sales AI)
  await storage.createChatLog({ chatId: chatId.toString(), role: 'user', content: text });

  if (isAdmin && adminModes.get(chatId)) {
    // Admin can also ask for analytics directly in text
    if (text.toLowerCase().includes("mijozlarni nima qiynayapti") || text.toLowerCase().includes("nima so'rayapti")) {
      const allData = await storage.getAllCustomerData();
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: `Admin savoliga juda qisqa va faqat muhim faktlar bilan javob bering. Savol: ${text}. Mijozlar ma'lumoti: ${JSON.stringify(allData)}` }],
      });
      await bot.sendMessage(chatId, response.choices[0]?.message?.content || "⚠️ Ma'lumot topilmadi.");
      return;
    }
    await bot.sendMessage(chatId, "⚙️ Admin rejimi faol. Tugmalardan foydalaning.");
    return;
  }

  try {
    const businessData = await storage.getBusinessInfo();
    const customerData = await storage.getCustomerData(chatId.toString());
    const recentLogs = await storage.getRecentChatLogs(chatId.toString(), 8); // 4 pairs of conversation
    const context = businessData ? businessData.content : "Biznes ma'lumoti yo'q.";
    
    const history = recentLogs.reverse().map(log => ({
      role: log.role as "user" | "assistant" | "system",
      content: log.content
    }));

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { 
          role: "system", 
          content: `Siz professional sotuvchisiz. Faqat ushbu biznes doirasida juda qisqa va aniq gapiring: "${context}". 
          Mijozning ismi: ${customerData?.name || "noma'lum"}.
          Vazifangiz: Mijoz bilan suhbat davomida uning ismini, qayerdanligini va muammosini aniqlash.
          Mijozga doimo ismini qo'shib, xushmuomalalik bilan murojaat qiling.
          Oldingi suhbat mazmunini hisobga oling va mantiqiy davom ettiring.
          Har doim qisqa javob bering (maksimal 2-3 jumla).
          Javobingiz oxirida JSON formatida (agar yangi ma'lumot bo'lsa) mana bunday belgi bilan ma'lumotni qaytaring: ###JSON{"name": "...", "location": "...", "pain_points": "..."}###.
          Agar savol biznesdan tashqari bo'lsa: "Keling ish mavzusidan chetlashmaymiz" deb javob bering.` 
        },
        ...history,
        { role: "user", content: text }
      ],
    });

    let reply = response.choices[0]?.message?.content || "";
    
    // Extract JSON for storage
    const jsonMatch = reply.match(/###JSON({.*?})###/);
    if (jsonMatch) {
      try {
        const extracted = JSON.parse(jsonMatch[1]);
        await storage.updateCustomerData(chatId.toString(), extracted);
        reply = reply.replace(/###JSON{.*?}/, "").trim(); // Clean up for user
      } catch (e) {}
    }

    await bot.sendMessage(chatId, reply);
    await storage.createChatLog({ chatId: chatId.toString(), role: 'assistant', content: reply });

  } catch (error) {
    console.error("AI Error:", error);
    await bot.sendMessage(chatId, "Xatolik yuz berdi.");
  }
});

bot.on('polling_error', (err) => console.error(err));

bot.on('callback_query', async (query) => {
  if (query.data === 'top_up') {
    await bot.answerCallbackQuery(query.id);
    awaitingTopUp.set(query.message!.chat.id, true);
    await bot.sendMessage(query.message!.chat.id, "💰 Qancha to'lov qilmoqchisiz? Faqat raqamda yozing:");
  }
});

export default bot;
