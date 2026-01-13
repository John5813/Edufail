import { db } from "./db";
import { chatLogs, businessInfo, customerData, type ChatLog, type InsertChatLog, type BusinessInfo, type InsertBusinessInfo, type CustomerData, type InsertCustomerData } from "@shared/schema";
import { desc, eq } from "drizzle-orm";

export interface IStorage {
  createChatLog(log: InsertChatLog): Promise<ChatLog>;
  getBusinessInfo(): Promise<BusinessInfo | undefined>;
  updateBusinessInfo(content: string): Promise<BusinessInfo>;
  getCustomerData(chatId: string): Promise<CustomerData | undefined>;
  updateCustomerData(chatId: string, data: Partial<InsertCustomerData>): Promise<CustomerData>;
  getAllCustomerData(): Promise<CustomerData[]>;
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

  async getCustomerData(chatId: string): Promise<CustomerData | undefined> {
    const [data] = await db.select().from(customerData).where(eq(customerData.chatId, chatId));
    return data;
  }

  async updateCustomerData(chatId: string, data: Partial<InsertCustomerData>): Promise<CustomerData> {
    const [existing] = await db.select().from(customerData).where(eq(customerData.chatId, chatId));
    if (existing) {
      const [updated] = await db.update(customerData).set(data).where(eq(customerData.chatId, chatId)).returning();
      return updated;
    } else {
      const [inserted] = await db.insert(customerData).values({ ...data, chatId } as InsertCustomerData).returning();
      return inserted;
    }
  }

  async getAllCustomerData(): Promise<CustomerData[]> {
    return await db.select().from(customerData);
  }
}

export const storage = new DatabaseStorage();
