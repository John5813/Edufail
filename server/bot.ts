import TelegramBot from 'node-telegram-bot-api';
import OpenAI from 'openai';
import { storage } from './storage';
import * as XLSX from 'xlsx';
import { tmpdir } from 'os';
import { join } from 'path';
import { writeFile, unlink } from 'fs/promises';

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
const awaitingBusinessInfo = new Map<number, 'append' | 'replace' | 'admin_link' | 'channel_link' | null>();
const awaitingTopUp = new Map<number, boolean>();
const registrationState = new Map<number, 'phone' | 'name' | 'gender' | 'province'>();

interface ExtractedKeywords {
  hasChildren?: string;
  budgetLevel?: string;
  timeAvailability?: string;
  motivation?: string;
  interests?: string;
  dislikes?: string;
  extractedInfo?: string;
}

function extractKeywords(text: string, existingData: any): ExtractedKeywords {
  const extracted: ExtractedKeywords = {};
  const lowerText = text.toLowerCase();

  // Bolalar haqida
  const childrenKeywords = [
    { patterns: ["o'g'lim", "oʻgʻlim", "uglim", "o'g'il"], value: "o'g'li bor" },
    { patterns: ["qizim", "qiz bola"], value: "qizi bor" },
    { patterns: ["farzandim", "bolam", "bolalarim", "farzandlarim"], value: "farzandlari bor" },
    { patterns: ["bola yo'q", "farzand yo'q", "farzandim yo'q"], value: "farzandi yo'q" }
  ];

  for (const keyword of childrenKeywords) {
    for (const pattern of keyword.patterns) {
      if (lowerText.includes(pattern)) {
        const existing = existingData?.hasChildren || "";
        if (!existing.includes(keyword.value)) {
          extracted.hasChildren = existing ? `${existing}, ${keyword.value}` : keyword.value;
        }
        break;
      }
    }
  }

  // Pul/byudjet haqida
  if (lowerText.includes("pulim kam") || lowerText.includes("pulim yo'q") || lowerText.includes("qimmat")) {
    extracted.budgetLevel = "kam";
  } else if (lowerText.includes("pulim ko'p") || lowerText.includes("pulim bor") || lowerText.includes("arzon emas")) {
    extracted.budgetLevel = "ko'p";
  } else if (lowerText.includes("o'rtacha") || lowerText.includes("moslashaman")) {
    extracted.budgetLevel = "o'rtacha";
  }

  // Vaqt haqida
  if (lowerText.includes("vaqtim kam") || lowerText.includes("vaqtim yo'q") || lowerText.includes("band")) {
    extracted.timeAvailability = "kam";
  } else if (lowerText.includes("vaqtim ko'p") || lowerText.includes("vaqtim bor") || lowerText.includes("bo'sh")) {
    extracted.timeAvailability = "ko'p";
  }

  // Motivatsiya
  if (lowerText.includes("erinaman") || lowerText.includes("dangasa") || lowerText.includes("qiynalaman")) {
    extracted.motivation = "past";
  } else if (lowerText.includes("hohlayman") || lowerText.includes("xohlayman") || lowerText.includes("tayyorman")) {
    extracted.motivation = "yuqori";
  }

  // Qiziqishlar - "...ga qiziqaman" yoki "...ni yoqtiraman"
  const interestPatterns = [
    /(.+?)(?:ga|ni)\s*qiziqaman/i,
    /(.+?)(?:ni|ga)\s*yoqtiraman/i,
    /qiziqaman\s+(.+)/i,
    /yoqtiraman\s+(.+)/i
  ];

  for (const pattern of interestPatterns) {
    const match = lowerText.match(pattern);
    if (match) {
      const interest = match[1]?.trim();
      if (interest && interest.length > 1 && interest.length < 50) {
        const existing = existingData?.interests || "";
        if (!existing.toLowerCase().includes(interest)) {
          extracted.interests = existing ? `${existing}, ${interest}` : interest;
        }
      }
    }
  }

  // Yoqmaydigan narsalar
  const dislikePatterns = [
    /(.+?)(?:ni|ga)?\s*yoqmaydi/i,
    /(.+?)\s*yomon/i,
    /(.+?)\s*xush kelmayman/i
  ];

  for (const pattern of dislikePatterns) {
    const match = lowerText.match(pattern);
    if (match) {
      const dislike = match[1]?.trim();
      if (dislike && dislike.length > 1 && dislike.length < 50) {
        const existing = existingData?.dislikes || "";
        if (!existing.toLowerCase().includes(dislike)) {
          extracted.dislikes = existing ? `${existing}, ${dislike}` : dislike;
        }
      }
    }
  }

  return extracted;
}

const UZBEKISTAN_PROVINCES = [
  "Toshkent", "Andijon", "Buxoro", "Farg'ona", "Jizzax", 
  "Xorazm", "Namangan", "Navoiy", "Qashqadaryo", "Samarqand", 
  "Sirdaryo", "Surxondaryo", "Qoraqalpog'iston"
];

console.log("Bot is starting with Registration & Extended Memory...");

bot.on('message', async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  const text = msg.text;

  const isAdmin = userId?.toString() === adminId;

  // Registration Flow: Phone
  if (msg.contact && registrationState.get(chatId) === 'phone') {
    await storage.updateCustomerData(chatId.toString(), { phone: msg.contact.phone_number });
    registrationState.set(chatId, 'name');
    await bot.sendMessage(chatId, "Rahmat! Endi ismingizni kiriting:", {
      reply_markup: { remove_keyboard: true }
    });
    return;
  }

  if (!text) return;

  // Handle Start / Registration
  if (text === '/start' && !isAdmin) {
    const existing = await storage.getCustomerData(chatId.toString());
    if (existing?.phone && existing?.name && existing?.gender && existing?.province) {
      await bot.sendMessage(chatId, `Xush kelibsiz, ${existing.name}! Sizga qanday yordam bera olaman?`);
      return;
    }
    
    registrationState.set(chatId, 'phone');
    await bot.sendMessage(chatId, "Assalomu alaykum! Botdan foydalanish uchun ro'yxatdan o'ting.\n\nTelefon raqamingizni yuboring:", {
      reply_markup: {
        keyboard: [[{ text: "📞 Telefon raqamni yuborish", request_contact: true }]],
        resize_keyboard: true,
        one_time_keyboard: true
      }
    });
    return;
  }

  // Registration Flow: Name
  if (registrationState.get(chatId) === 'name' && !isAdmin) {
    await storage.updateCustomerData(chatId.toString(), { name: text });
    registrationState.set(chatId, 'gender');
    
    await bot.sendMessage(chatId, "Jinsizni tanlang:", {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "👨 Erkak", callback_data: "gender_erkak" },
            { text: "👩 Ayol", callback_data: "gender_ayol" }
          ]
        ]
      }
    });
    return;
  }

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
            [{ text: "👥 Mijozlar ma'lumoti" }, { text: "💳 Bot hisobi" }],
            [{ text: "👤 Foydalanuvchi rejimi" }]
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

  if (text === "👥 Mijozlar ma'lumoti" && isAdmin) {
    try {
      const allCustomers = await storage.getAllCustomerData();
      if (allCustomers.length === 0) {
        await bot.sendMessage(chatId, "Hozircha mijozlar ma'lumotlari mavjud emas.");
        return;
      }

      // Prepare data for Excel
      const data = allCustomers.map(c => ({
        "ID": c.id,
        "Chat ID": c.chatId,
        "Ism": c.name || "",
        "Tel": c.phone || "",
        "Jins": c.gender || "",
        "Viloyat": c.province || "",
        "Muammolar": c.painPoints || "",
        "Qisqacha": c.summary || "",
        "Bolalar": c.hasChildren || "",
        "Byudjet": c.budgetLevel || "",
        "Vaqt": c.timeAvailability || "",
        "Motivatsiya": c.motivation || "",
        "Qiziqishlar": c.interests || "",
        "Yoqmaydi": c.dislikes || "",
        "Qo'shimcha": c.extractedInfo || "",
        "Sana": c.updatedAt?.toLocaleString() || ""
      }));

      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Mijozlar");

      const filePath = join(tmpdir(), `mijozlar_${Date.now()}.xlsx`);
      const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      await writeFile(filePath, buffer);

      await bot.sendDocument(chatId, filePath, { caption: "Barcha mijozlar ro'yxati" });
      await unlink(filePath);
    } catch (e) {
      console.error("Excel export error:", e);
      await bot.sendMessage(chatId, "Excel faylini tayyorlashda xatolik yuz berdi.");
    }
    return;
  }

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
    const info = await storage.getBusinessInfo();
    const opts = {
      reply_markup: {
        inline_keyboard: [
          [{ text: "➕ Yangi ma'lumot qo'shish", callback_data: 'update_info_append' }],
          [{ text: "🔄 Borini almashtirish", callback_data: 'update_info_replace' }],
          [{ text: "🗑 Hammasini o'chirish", callback_data: 'delete_info_confirm' }]
        ]
      }
    };
    
    const content = info?.content || "Ma'lumot kiritilmagan.";
    if (content.length > 3500) {
      await bot.sendMessage(chatId, "Hozirgi ma'lumot (uzunligi sababli qisqartirildi):\n\n" + content.substring(0, 3500) + "...", opts);
    } else {
      await bot.sendMessage(chatId, `Hozirgi ma'lumot:\n\n${content}\n\n❓ Qanday usulda ma'lumotni o'zgartirmoqchisiz?`, opts);
    }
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
      awaitingBusinessInfo.set(chatId, 'admin_link');
      await bot.sendMessage(chatId, "Ma'lumot qo'shildi. Endi mijozlar bog'lanishi uchun admin linkini yuboring (masalan: https://t.me/admin_username):");
    } else if (currentAwaitingMode === 'replace') {
      await storage.updateBusinessInfo(text);
      awaitingBusinessInfo.set(chatId, 'admin_link');
      await bot.sendMessage(chatId, "Ma'lumot yangilandi. Endi mijozlar bog'lanishi uchun admin linkini yuboring (masalan: https://t.me/admin_username):");
    } else if (currentAwaitingMode === 'admin_link') {
      await storage.updateAdminLink(text);
      awaitingBusinessInfo.set(chatId, 'channel_link');
      await bot.sendMessage(chatId, "Admin linki saqlandi. Endi kanal linkini yuboring (masalan: https://t.me/channel_name):");
    } else if (currentAwaitingMode === 'channel_link') {
      await storage.updateChannelLink(text);
      awaitingBusinessInfo.delete(chatId);
      await bot.sendMessage(chatId, "Barcha ma'lumotlar saqlandi! ✅");
    }
    return;
  }

  // User Mode (Sales AI)
  await storage.createChatLog({ chatId: chatId.toString(), role: 'user', content: text });

  // Kalit so'zlarni aniqlash va saqlash
  const existingCustomer = await storage.getCustomerData(chatId.toString());
  const extractedKeywords = extractKeywords(text, existingCustomer);
  
  if (Object.keys(extractedKeywords).length > 0) {
    await storage.updateCustomerData(chatId.toString(), extractedKeywords);
    console.log(`[Keyword Extraction] Chat ${chatId}:`, extractedKeywords);
  }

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
    
    // Registration check for regular users
    if (!isAdmin && (!customerData?.phone || !customerData?.name || !customerData?.province)) {
      await bot.sendMessage(chatId, "Iltimos, avval ro'yxatdan o'ting. /start buyrug'ini bosing.");
      return;
    }

    const recentLogs = await storage.getRecentChatLogs(chatId.toString(), 40); // 20 pairs of conversation
    
    if (!businessData || !businessData.content || businessData.content.trim() === "") {
      await bot.sendMessage(chatId, "Hozircha men hech kimga xizmat qilmayapman. Iltimos, keyinroq urinib ko'ring.");
      return;
    }

    const context = businessData.content;
    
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
          Mijoz ma'lumotlari: Ismi: ${customerData?.name || "noma'lum"}, Viloyat: ${customerData?.province || "noma'lum"}.
          Vazifangiz: Mijozga yordam berish va uni nima qiynayotganini (muammosini) aniqlash.
          Mijozga doimo ismini qo'shib, xushmuomalalik bilan murojaat qiling.
          Oldingi suhbat mazmunini (oxirgi 20 ta suhbat) hisobga oling va mantiqiy davom ettiring.
          Har doim qisqa javob bering (maksimal 2-3 jumla).
          Linklar yoki manzillarni chiroyli va tartib bilan bering (masalan: [nomi](link)).
          Javobingiz oxirida JSON formatida (agar yangi muammo aniqlansa) mana bunday belgi bilan ma'lumotni qaytaring: ###JSON{"pain_points": "..."}###.
          MUHIM: Agar mijoz savoliga javob berishga aniq ma'lumot yetarli bo'lmasa, javobingiz oxiriga ###UNKNOWN_QUESTION### flagini qo'shing va mijozga admin bilan bog'lanishni maslahat bering.
          MUHIM: Javobingiz ichida ###JSON...### yoki ###UNKNOWN_QUESTION### blokini mijoz ko'rmasligi kerak, u faqat ma'lumot saqlash uchun.
          Agar savol biznesdan yoki suhbat mavzusidan butunlay chetda bo'lsa, mijozga juda muloyimlik bilan mavzuga qaytishni iltimos qiling (masalan: "Keling, vaqtingizni qadrlagan holda asosiy maqsadimizga qaytaylik").` 
        },
        ...history,
        { role: "user", content: text }
      ],
    });

    let reply = response.choices[0]?.message?.content || "";
    
    // Extract JSON for storage and clean the reply for the user
    const jsonMatch = reply.match(/###JSON({.*?})###/);
    const isUnknown = reply.includes("###UNKNOWN_QUESTION###");
    
    if (jsonMatch) {
      try {
        const extracted = JSON.parse(jsonMatch[1]);
        await storage.updateCustomerData(chatId.toString(), extracted);
      } catch (e) {
        console.error("JSON parse error:", e);
      }
    }

    // Clean up all flags for the user
    reply = reply.replace(/###JSON.*?###/g, "")
                 .replace(/###UNKNOWN_QUESTION###/g, "")
                 .replace(/\[.*?\]\(.*?\)/g, "") // Remove ALL markdown links
                 .replace(/https?:\/\/\S+/g, "") // Remove ALL raw URLs
                 .replace(/\*/g, "")
                 .trim();

    const replyOptions: any = {};
    if (isUnknown || reply.toLowerCase().includes("admin") || reply.toLowerCase().includes("bog'lanish")) {
      const inline_keyboard = [];
      if (businessData.adminLink) {
        inline_keyboard.push([{ text: "👨‍💻 Admin bilan bog'lanish", url: businessData.adminLink }]);
      }
      if (businessData.channelLink) {
        inline_keyboard.push([{ text: "📢 Kanalimizga a'zo bo'lish", url: businessData.channelLink }]);
      }
      if (inline_keyboard.length > 0) {
        replyOptions.reply_markup = { inline_keyboard };
      }
    }

    if (isUnknown) {
      const customer = await storage.getCustomerData(chatId.toString());
      const adminMsg = `❓ **YANGI NOMA'LUM SAVOL**\n\n👤 **Mijoz:** ${customer?.name || "Noma'lum"}\n📍 **Viloyat:** ${customer?.province || "Noma'lum"}\n📞 **Tel:** ${customer?.phone || "Noma'lum"}\n\n💬 **Savol:** ${text}\n\n⚠️ *Bu savolga menda ma'lumot yo'q.*`;
      
      const opts = {
        reply_markup: {
          inline_keyboard: [
            [{ text: "➕ Ma'lumot qo'shish", callback_data: `add_info_${chatId}` }],
            [{ text: "❌ Qoldirib ketish", callback_data: `ignore_q_${chatId}` }]
          ]
        },
        parse_mode: 'Markdown' as any
      };
      await bot.sendMessage(adminId!, adminMsg, opts);
    }

    await bot.sendMessage(chatId, reply, replyOptions);
    await storage.createChatLog({ chatId: chatId.toString(), role: 'assistant', content: reply });

  } catch (error) {
    console.error("AI Error:", error);
    await bot.sendMessage(chatId, "Xatolik yuz berdi.");
  }
});

bot.on('polling_error', (err) => console.error(err));

bot.on('callback_query', async (query) => {
  const chatId = query.message!.chat.id;
  const data = query.data || "";

  if (data === 'top_up') {
    await bot.answerCallbackQuery(query.id);
    awaitingTopUp.set(chatId, true);
    await bot.sendMessage(chatId, "💰 Qancha to'lov qilmoqchisiz? Faqat raqamda yozing:");
    return;
  }

  if (data === 'update_info_append') {
    await bot.answerCallbackQuery(query.id);
    awaitingBusinessInfo.set(chatId, 'append');
    await bot.sendMessage(chatId, "📥 Iltimos, qo'shiladigan yangi ma'lumotni yuboring:");
    return;
  }

  if (data === 'update_info_replace') {
    await bot.answerCallbackQuery(query.id);
    awaitingBusinessInfo.set(chatId, 'replace');
    await bot.sendMessage(chatId, "📥 Iltimos, butunlay yangi ma'lumotni yuboring (eskisi o'chib ketadi):");
    return;
  }

  if (data === 'delete_info_confirm') {
    await bot.answerCallbackQuery(query.id);
    const opts = {
      reply_markup: {
        inline_keyboard: [
          [{ text: "✅ Ha, o'chirilsin", callback_data: 'delete_info_final' }],
          [{ text: "❌ Yo'q, bekor qilish", callback_data: 'ignore_q_delete' }]
        ]
      }
    };
    await bot.sendMessage(chatId, "⚠️ Diqqat! Barcha biznes ma'lumotlarini butkul o'chirib tashlamoqchimisiz?", opts);
    return;
  }

  if (data === 'delete_info_final') {
    await bot.answerCallbackQuery(query.id);
    await storage.updateBusinessInfo("");
    // Also clear recent chat logs to prevent AI from remembering old data
    await storage.clearChatLogs(chatId.toString());
    await bot.sendMessage(chatId, "🗑 Barcha biznes ma'lumotlari va muloqot xotirasi mutlaqo o'chirildi.");
    return;
  }

  if (data === 'ignore_q_delete') {
    await bot.answerCallbackQuery(query.id);
    await bot.deleteMessage(chatId, query.message!.message_id);
    await bot.sendMessage(chatId, "O'chirish bekor qilindi.");
    return;
  }

  if (data.startsWith('add_info_')) {
    await bot.answerCallbackQuery(query.id);
    awaitingBusinessInfo.set(chatId, 'append');
    await bot.sendMessage(chatId, "📥 Iltimos, ushbu savolga doir yangi ma'lumotni yuboring. U biznes ma'lumotlariga qo'shiladi:");
    return;
  }

  if (data.startsWith('ignore_q_')) {
    await bot.answerCallbackQuery(query.id);
    await bot.deleteMessage(chatId, query.message!.message_id);
    return;
  }

  // Gender selection callback
  if (data.startsWith('gender_')) {
    const gender = data === 'gender_erkak' ? 'erkak' : 'ayol';
    await storage.updateCustomerData(chatId.toString(), { gender });
    registrationState.set(chatId, 'province');
    
    await bot.answerCallbackQuery(query.id);
    // Remove the gender selection buttons from the previous message
    await bot.editMessageReplyMarkup({ inline_keyboard: [] }, { 
      chat_id: chatId, 
      message_id: query.message!.message_id 
    });
    
    const inline_keyboard = [];
    for (let i = 0; i < UZBEKISTAN_PROVINCES.length; i += 2) {
      const row = [
        { text: UZBEKISTAN_PROVINCES[i], callback_data: `prov_${UZBEKISTAN_PROVINCES[i]}` }
      ];
      if (UZBEKISTAN_PROVINCES[i+1]) {
        row.push({ text: UZBEKISTAN_PROVINCES[i+1], callback_data: `prov_${UZBEKISTAN_PROVINCES[i+1]}` });
      }
      inline_keyboard.push(row);
    }

    await bot.sendMessage(chatId, "Qaysi viloyatdansiz?", {
      reply_markup: { inline_keyboard }
    });
    return;
  }

  if (data.startsWith('prov_')) {
    const province = (query.data as string).replace('prov_', '');
    await storage.updateCustomerData(chatId.toString(), { province });
    registrationState.delete(chatId);
    
    const customer = await storage.getCustomerData(chatId.toString());
    const businessData = await storage.getBusinessInfo();
    const context = businessData ? businessData.content : "";
    
    await bot.answerCallbackQuery(query.id);
    // Remove the province selection buttons from the previous message
    await bot.editMessageReplyMarkup({ inline_keyboard: [] }, { 
      chat_id: chatId, 
      message_id: query.message!.message_id 
    });
    
    // AI based introduction - bot introduces itself based on business info
    const genderText = customer?.gender === 'erkak' ? 'aka' : 'opa';
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { 
          role: "system", 
          content: `Siz professional sotuvchi yordamchisisiz. Biznes ma'lumotlari: "${context}". 
          Mijoz hozirgina ro'yxatdan o'tdi. 
          Ismi: ${customer?.name}
          Jinsi: ${customer?.gender} (${genderText} deb murojaat qiling)
          Viloyati: ${customer?.province}
          
          Vazifangiz: 
          1. O'zingizni va kompaniyani biznes ma'lumotlaridan kelib chiqib qisqacha tanishtiring
          2. Kompaniya nima bilan shug'ullanishini tushuntiring
          3. Mijozga qanday yordam bera olishingizni ayting
          
          Juda muloyim va samimiy bo'ling. Mijozning ismini va ${genderText} so'zini ishlatib murojaat qiling.
          Maksimal 4-5 ta qisqa jumla bilan javob bering.` 
        }
      ],
    });
    
    const intro = response.choices[0]?.message?.content || `Rahmat, ${customer?.name} ${genderText}! Ro'yxatdan muvaffaqiyatli o'tdingiz. Sizga qanday yordam bera olaman?`;
    await bot.sendMessage(chatId, intro);

    // Notify Admin about new customer
    if (adminId) {
      const adminNotifyMsg = `🔔 **YANGI MIJOZ RO'YXATDAN O'TDI**\n\n` +
        `👤 **Ism:** ${customer?.name || "Noma'lum"}\n` +
        `📞 **Tel:** ${customer?.phone || "Noma'lum"}\n` +
        `📍 **Viloyat:** ${customer?.province || "Noma'lum"}\n` +
        `⚧ **Jins:** ${customer?.gender || "Noma'lum"}`;
      await bot.sendMessage(adminId, adminNotifyMsg, { parse_mode: 'Markdown' });
    }
  }
});

export default bot;
