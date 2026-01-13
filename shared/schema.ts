import { pgTable, text, serial, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const botSettings = pgTable("bot_settings", {
  id: serial("id").primaryKey(),
  telegramToken: text("telegram_token").notNull(),
  openRouterApiKey: text("open_router_api_key").notNull(),
  systemPrompt: text("system_prompt").notNull().default("You are a helpful assistant."),
  model: text("model").notNull().default("openai/gpt-3.5-turbo"),
  isActive: boolean("is_active").notNull().default(false),
});

export const insertBotSettingsSchema = createInsertSchema(botSettings);

export type BotSettings = typeof botSettings.$inferSelect;
export type InsertBotSettings = z.infer<typeof insertBotSettingsSchema>;

export const chatLogs = pgTable("chat_logs", {
  id: serial("id").primaryKey(),
  chatId: text("chat_id").notNull(),
  role: text("role").notNull(), // 'user' or 'assistant'
  content: text("content").notNull(),
  timestamp: timestamp("timestamp").defaultNow(),
});

export const insertChatLogSchema = createInsertSchema(chatLogs).omit({ id: true, timestamp: true });
export type ChatLog = typeof chatLogs.$inferSelect;
export type InsertChatLog = z.infer<typeof insertChatLogSchema>;
