import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, serial, bigint } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const dataBackups = pgTable("data_backups", {
  id: serial("id").primaryKey(),
  deviceId: varchar("device_id", { length: 255 }).notNull().unique(),
  data: text("data").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const sharedData = pgTable("shared_data", {
  id: serial("id").primaryKey(),
  dataType: varchar("data_type", { length: 50 }).notNull(),
  data: text("data").notNull(),
  version: bigint("version", { mode: "number" }).notNull().default(1),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: varchar("updated_by", { length: 255 }),
});

export const messengerConversations = pgTable("messenger_conversations", {
  id: serial("id").primaryKey(),
  senderId: varchar("sender_id", { length: 255 }).notNull(),
  senderName: varchar("sender_name", { length: 255 }),
  senderProfilePic: text("sender_profile_pic"),
  platform: varchar("platform", { length: 20 }).notNull().default("messenger"),
  pageId: varchar("page_id", { length: 255 }),
  pageName: varchar("page_name", { length: 255 }),
  lastMessage: text("last_message"),
  lastMessageAt: timestamp("last_message_at").defaultNow(),
  unreadCount: bigint("unread_count", { mode: "number" }).notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const messengerMessages = pgTable("messenger_messages", {
  id: serial("id").primaryKey(),
  conversationId: bigint("conversation_id", { mode: "number" }).notNull(),
  senderId: varchar("sender_id", { length: 255 }).notNull(),
  messageText: text("message_text"),
  attachmentUrl: text("attachment_url"),
  attachmentType: varchar("attachment_type", { length: 50 }),
  isFromPage: bigint("is_from_page", { mode: "number" }).notNull().default(0),
  timestamp: timestamp("timestamp").defaultNow(),
  mid: varchar("mid", { length: 255 }),
});

export const imageStore = pgTable("image_store", {
  id: serial("id").primaryKey(),
  filename: varchar("filename", { length: 255 }).notNull().unique(),
  data: text("data").notNull(),
  mimeType: varchar("mime_type", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
