import { db } from "./db";
import { chatLogs, type ChatLog, type InsertChatLog } from "@shared/schema";

export interface IStorage {
  createChatLog(log: InsertChatLog): Promise<ChatLog>;
}

export class DatabaseStorage implements IStorage {
  async createChatLog(log: InsertChatLog): Promise<ChatLog> {
    const [inserted] = await db.insert(chatLogs).values(log).returning();
    return inserted;
  }
}

export const storage = new DatabaseStorage();
