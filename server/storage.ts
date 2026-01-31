import { db } from "./db";
import { chatLogs, businessInfo, customerData, adminAccount, type ChatLog, type InsertChatLog, type BusinessInfo, type InsertBusinessInfo, type CustomerData, type InsertCustomerData } from "@shared/schema";
import { desc, eq } from "drizzle-orm";

export interface IStorage {
  createChatLog(log: InsertChatLog): Promise<ChatLog>;
  getBusinessInfo(): Promise<BusinessInfo | undefined>;
  updateBusinessInfo(content: string): Promise<BusinessInfo>;
  updateAdminLink(link: string): Promise<void>;
  updateChannelLink(link: string): Promise<void>;
  getCustomerData(chatId: string): Promise<CustomerData | undefined>;
  updateCustomerData(chatId: string, data: Partial<InsertCustomerData>): Promise<CustomerData>;
  getAllCustomerData(): Promise<CustomerData[]>;
  getAdminAccount(): Promise<{ id: number; balance: number; lastDeductionAt: Date | null }>;
  updateAdminBalance(amount: number): Promise<void>;
  updateLastDeduction(date: Date): Promise<void>;
  getRecentChatLogs(chatId: string, limit: number): Promise<ChatLog[]>;
  clearChatLogs(chatId: string): Promise<void>;
  clearAllBusinessInfo(): Promise<void>;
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
    if (!content || content.trim() === "") {
      await this.clearAllBusinessInfo();
      return { id: 0, content: "", adminLink: null, channelLink: null, updatedAt: new Date() };
    }
    const [inserted] = await db.insert(businessInfo).values({ content }).returning();
    return inserted;
  }

  async updateAdminLink(adminLink: string): Promise<void> {
    const last = await this.getBusinessInfo();
    if (last) {
      await db.update(businessInfo).set({ adminLink }).where(eq(businessInfo.id, last.id));
    }
  }

  async updateChannelLink(channelLink: string): Promise<void> {
    const last = await this.getBusinessInfo();
    if (last) {
      await db.update(businessInfo).set({ channelLink }).where(eq(businessInfo.id, last.id));
    }
  }

  async clearAllBusinessInfo(): Promise<void> {
    await db.delete(businessInfo);
  }

  async clearChatLogs(chatId: string): Promise<void> {
    await db.delete(chatLogs).where(eq(chatLogs.chatId, chatId));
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

  async getAdminAccount(): Promise<{ id: number; balance: number; lastDeductionAt: Date | null }> {
    const [account] = await db.select().from(adminAccount).limit(1);
    if (!account) {
      const [newAccount] = await db.insert(adminAccount).values({ balance: 100000 }).returning();
      return newAccount;
    }
    return account;
  }

  async updateAdminBalance(amount: number): Promise<void> {
    const account = await this.getAdminAccount();
    await db.update(adminAccount).set({ balance: account.balance + amount }).where(eq(adminAccount.id, account.id));
  }

  async updateLastDeduction(date: Date): Promise<void> {
    const account = await this.getAdminAccount();
    await db.update(adminAccount).set({ lastDeductionAt: date }).where(eq(adminAccount.id, account.id));
  }

  async getRecentChatLogs(chatId: string, limit: number): Promise<ChatLog[]> {
    return await db.select().from(chatLogs)
      .where(eq(chatLogs.chatId, chatId))
      .orderBy(desc(chatLogs.timestamp))
      .limit(limit);
  }
}

export const storage = new DatabaseStorage();

