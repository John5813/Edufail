import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const chatLogs = pgTable("chat_logs", {
  id: serial("id").primaryKey(),
  chatId: text("chat_id").notNull(),
  role: text("role").notNull(),
  content: text("content").notNull(),
  timestamp: timestamp("timestamp").defaultNow(),
});

export const businessInfo = pgTable("business_info", {
  id: serial("id").primaryKey(),
  content: text("content").notNull(),
  adminLink: text("admin_link"),
  channelLink: text("channel_link"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const customerData = pgTable("customer_data", {
  id: serial("id").primaryKey(),
  chatId: text("chat_id").notNull().unique(),
  name: text("name"),
  gender: text("gender"), // "erkak" yoki "ayol"
  location: text("location"),
  phone: text("phone"),
  province: text("province"),
  painPoints: text("pain_points"),
  summary: text("summary"),
  // Kalit so'zlardan olingan ma'lumotlar
  hasChildren: text("has_children"), // "o'g'li bor", "qizi bor", "farzandlari bor"
  budgetLevel: text("budget_level"), // "kam", "ko'p", "o'rtacha"
  timeAvailability: text("time_availability"), // "kam", "ko'p"
  motivation: text("motivation"), // "past" (erinaman), "yuqori"
  interests: text("interests"), // Qiziqishlari ro'yxati
  dislikes: text("dislikes"), // Yoqmaydigan narsalar
  extractedInfo: text("extracted_info"), // Boshqa aniqlangan ma'lumotlar
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const adminAccount = pgTable("admin_account", {
  id: serial("id").primaryKey(),
  balance: integer("balance").notNull().default(700), // Cents (7$ = 700 cents)
  lastDeductionAt: timestamp("last_deduction_at").defaultNow(),
});

export const insertChatLogSchema = createInsertSchema(chatLogs).omit({ id: true, timestamp: true });
export type ChatLog = typeof chatLogs.$inferSelect;
export type InsertChatLog = z.infer<typeof insertChatLogSchema>;

export const insertBusinessInfoSchema = createInsertSchema(businessInfo).omit({ id: true, updatedAt: true });
export type BusinessInfo = typeof businessInfo.$inferSelect;
export type InsertBusinessInfo = z.infer<typeof insertBusinessInfoSchema>;

export const insertCustomerDataSchema = createInsertSchema(customerData).omit({ id: true, updatedAt: true });
export type CustomerData = typeof customerData.$inferSelect;
export type InsertCustomerData = z.infer<typeof insertCustomerDataSchema>;
