import { db } from "./db";
import { chatLogs, businessInfo, type ChatLog, type InsertChatLog, type BusinessInfo, type InsertBusinessInfo } from "@shared/schema";
import { desc } from "drizzle-orm";

export interface IStorage {
  createChatLog(log: InsertChatLog): Promise<ChatLog>;
  getBusinessInfo(): Promise<BusinessInfo | undefined>;
  updateBusinessInfo(content: string): Promise<BusinessInfo>;
}

export class DatabaseStorage implements IStorage {
  async createChatLog(log: InsertChatLog): Promise<ChatLog> {
    const [inserted] = await db.insert(chatLogs).values(log).returning();
    return inserted;
  }

  async getBusinessInfo(): Promise<BusinessInfo | undefined> {
    const [info] = await db.select().from(businessInfo).orderBy(desc(businessInfo.updatedAt)).limit(1);
    return info;
  }

  async updateBusinessInfo(content: string): Promise<BusinessInfo> {
    const [inserted] = await db.insert(businessInfo).values({ content }).returning();
    return inserted;
  }
}

export const storage = new DatabaseStorage();
