import { db } from "./db";
import { botSettings, chatLogs, type BotSettings, type InsertBotSettings, type ChatLog, type InsertChatLog } from "@shared/schema";
import { eq, desc } from "drizzle-orm";

export interface IStorage {
  getBotSettings(): Promise<BotSettings | undefined>;
  updateBotSettings(settings: InsertBotSettings): Promise<BotSettings>;
  getChatLogs(): Promise<ChatLog[]>;
  createChatLog(log: InsertChatLog): Promise<ChatLog>;
}

export class DatabaseStorage implements IStorage {
  async getBotSettings(): Promise<BotSettings | undefined> {
    const [settings] = await db.select().from(botSettings).limit(1);
    return settings;
  }

  async updateBotSettings(settings: InsertBotSettings): Promise<BotSettings> {
    // Check if settings exist, if so update, else insert
    const [existing] = await db.select().from(botSettings).limit(1);
    
    if (existing) {
      const [updated] = await db.update(botSettings)
        .set(settings)
        .where(eq(botSettings.id, existing.id))
        .returning();
      return updated;
    } else {
      const [inserted] = await db.insert(botSettings).values(settings).returning();
      return inserted;
    }
  }

  async getChatLogs(): Promise<ChatLog[]> {
    return await db.select().from(chatLogs).orderBy(desc(chatLogs.timestamp)).limit(100);
  }

  async createChatLog(log: InsertChatLog): Promise<ChatLog> {
    const [inserted] = await db.insert(chatLogs).values(log).returning();
    return inserted;
  }
}

export const storage = new DatabaseStorage();
