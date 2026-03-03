var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// server/index.ts
import express from "express";

// server/routes.ts
import { createServer } from "node:http";
import { createHash } from "crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import multer from "multer";

// server/db.ts
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

// shared/schema.ts
var schema_exports = {};
__export(schema_exports, {
  dataBackups: () => dataBackups,
  imageStore: () => imageStore,
  insertUserSchema: () => insertUserSchema,
  messengerConversations: () => messengerConversations,
  messengerMessages: () => messengerMessages,
  sharedData: () => sharedData,
  users: () => users
});
import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, serial, bigint } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
var users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull()
});
var dataBackups = pgTable("data_backups", {
  id: serial("id").primaryKey(),
  deviceId: varchar("device_id", { length: 255 }).notNull().unique(),
  data: text("data").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});
var sharedData = pgTable("shared_data", {
  id: serial("id").primaryKey(),
  dataType: varchar("data_type", { length: 50 }).notNull(),
  data: text("data").notNull(),
  version: bigint("version", { mode: "number" }).notNull().default(1),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: varchar("updated_by", { length: 255 })
});
var messengerConversations = pgTable("messenger_conversations", {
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
  createdAt: timestamp("created_at").defaultNow()
});
var messengerMessages = pgTable("messenger_messages", {
  id: serial("id").primaryKey(),
  conversationId: bigint("conversation_id", { mode: "number" }).notNull(),
  senderId: varchar("sender_id", { length: 255 }).notNull(),
  messageText: text("message_text"),
  attachmentUrl: text("attachment_url"),
  attachmentType: varchar("attachment_type", { length: 50 }),
  isFromPage: bigint("is_from_page", { mode: "number" }).notNull().default(0),
  timestamp: timestamp("timestamp").defaultNow(),
  mid: varchar("mid", { length: 255 })
});
var imageStore = pgTable("image_store", {
  id: serial("id").primaryKey(),
  filename: varchar("filename", { length: 255 }).notNull().unique(),
  data: text("data").notNull(),
  mimeType: varchar("mime_type", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow()
});
var insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true
});

// server/db.ts
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be set");
}
var pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL
});
var db = drizzle(pool, { schema: schema_exports });

// server/routes.ts
import { eq, desc, and } from "drizzle-orm";
function generateDeviceToken(deviceId) {
  const secret = process.env.SESSION_SECRET || "riva_backup_secret_2024";
  return createHash("sha256").update(deviceId + secret).digest("hex").substring(0, 32);
}
function validateDeviceAuth(deviceId, token) {
  return generateDeviceToken(deviceId) === token;
}
async function registerRoutes(app2) {
  app2.get("/api/device-token/:deviceId", (req, res) => {
    const { deviceId } = req.params;
    if (!deviceId || deviceId.length < 10) {
      return res.status(400).json({ error: "Invalid deviceId" });
    }
    const token = generateDeviceToken(deviceId);
    res.json({ token });
  });
  app2.post("/api/backup", async (req, res) => {
    try {
      const { deviceId, token, orders, directSales, reservedProducts, staffMembers } = req.body;
      if (!deviceId || !token) {
        return res.status(400).json({ error: "deviceId and token required" });
      }
      if (!validateDeviceAuth(deviceId, token)) {
        return res.status(403).json({ error: "Invalid token" });
      }
      const backupData = JSON.stringify({
        orders: Array.isArray(orders) ? orders : [],
        directSales: Array.isArray(directSales) ? directSales : [],
        reservedProducts: Array.isArray(reservedProducts) ? reservedProducts : [],
        staffMembers: Array.isArray(staffMembers) ? staffMembers : []
      });
      if (backupData.length > 10 * 1024 * 1024) {
        return res.status(413).json({ error: "Backup data too large" });
      }
      const existing = await db.select().from(dataBackups).where(eq(dataBackups.deviceId, deviceId)).limit(1);
      if (existing.length > 0) {
        await db.update(dataBackups).set({ data: backupData, updatedAt: /* @__PURE__ */ new Date() }).where(eq(dataBackups.deviceId, deviceId));
      } else {
        await db.insert(dataBackups).values({
          deviceId,
          data: backupData
        });
      }
      res.json({ success: true, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
    } catch (error) {
      console.error("Backup error:", error);
      res.status(500).json({ error: "Backup failed" });
    }
  });
  app2.get("/api/backup/:deviceId", async (req, res) => {
    try {
      const { deviceId } = req.params;
      const token = req.headers["x-device-token"];
      if (!token || !validateDeviceAuth(deviceId, token)) {
        return res.status(403).json({ error: "Invalid token" });
      }
      const result = await db.select().from(dataBackups).where(eq(dataBackups.deviceId, deviceId)).orderBy(desc(dataBackups.updatedAt)).limit(1);
      if (result.length === 0) {
        return res.status(404).json({ error: "No backup found" });
      }
      const data = JSON.parse(result[0].data);
      res.json({
        success: true,
        data,
        lastBackup: result[0].updatedAt?.toISOString()
      });
    } catch (error) {
      console.error("Restore error:", error);
      res.status(500).json({ error: "Restore failed" });
    }
  });
  app2.get("/api/sync/version", async (_req, res) => {
    try {
      const rows = await db.select({
        dataType: sharedData.dataType,
        version: sharedData.version,
        updatedAt: sharedData.updatedAt
      }).from(sharedData);
      const versions = {};
      for (const row of rows) {
        versions[row.dataType] = {
          version: row.version,
          updatedAt: row.updatedAt?.toISOString() || ""
        };
      }
      res.json({ success: true, versions });
    } catch (error) {
      console.error("Sync version error:", error);
      res.status(500).json({ error: "Failed to get versions" });
    }
  });
  app2.get("/api/sync/:dataType", async (req, res) => {
    try {
      const { dataType } = req.params;
      const validTypes = ["orders", "directSales", "reservedProducts", "staffMembers", "trackedOrders", "stories"];
      if (!validTypes.includes(dataType)) {
        return res.status(400).json({ error: "Invalid data type" });
      }
      const result = await db.select().from(sharedData).where(eq(sharedData.dataType, dataType)).limit(1);
      if (result.length === 0) {
        return res.json({ success: true, data: [], version: 0 });
      }
      const data = JSON.parse(result[0].data);
      res.json({
        success: true,
        data,
        version: result[0].version,
        updatedAt: result[0].updatedAt?.toISOString()
      });
    } catch (error) {
      console.error("Sync fetch error:", error);
      res.status(500).json({ error: "Failed to fetch data" });
    }
  });
  app2.post("/api/order-sequence/next", async (req, res) => {
    try {
      const seqType = "orderSequence";
      const existing = await db.select().from(sharedData).where(eq(sharedData.dataType, seqType)).limit(1);
      let nextSeq = 1;
      if (existing.length > 0) {
        nextSeq = existing[0].version + 1;
        await db.update(sharedData).set({
          data: JSON.stringify({ sequence: nextSeq }),
          version: nextSeq,
          updatedAt: /* @__PURE__ */ new Date(),
          updatedBy: req.body.deviceId || "unknown"
        }).where(eq(sharedData.dataType, seqType));
      } else {
        const ordersRow = await db.select().from(sharedData).where(eq(sharedData.dataType, "orders")).limit(1);
        if (ordersRow.length > 0) {
          try {
            const orders = JSON.parse(ordersRow[0].data);
            if (Array.isArray(orders) && orders.length > 0) {
              const maxNum = Math.max(...orders.map((o) => o.orderNumber || 0));
              nextSeq = maxNum + 1;
            }
          } catch {
          }
        }
        await db.insert(sharedData).values({
          dataType: seqType,
          data: JSON.stringify({ sequence: nextSeq }),
          version: nextSeq,
          updatedBy: req.body.deviceId || "unknown"
        });
      }
      res.json({ success: true, sequence: nextSeq });
    } catch (error) {
      console.error("Order sequence error:", error);
      res.status(500).json({ error: "Failed to get next sequence" });
    }
  });
  app2.post("/api/sync/:dataType", async (req, res) => {
    try {
      const { dataType } = req.params;
      const validTypes = ["orders", "directSales", "reservedProducts", "staffMembers", "trackedOrders", "stories"];
      if (!validTypes.includes(dataType)) {
        return res.status(400).json({ error: "Invalid data type" });
      }
      const { data, deviceId } = req.body;
      if (!data) {
        return res.status(400).json({ error: "Data is required" });
      }
      const jsonData = JSON.stringify(Array.isArray(data) ? data : []);
      if (jsonData.length > 10 * 1024 * 1024) {
        return res.status(413).json({ error: "Data too large" });
      }
      const existing = await db.select().from(sharedData).where(eq(sharedData.dataType, dataType)).limit(1);
      let newVersion = 1;
      if (existing.length > 0) {
        newVersion = existing[0].version + 1;
        await db.update(sharedData).set({
          data: jsonData,
          version: newVersion,
          updatedAt: /* @__PURE__ */ new Date(),
          updatedBy: deviceId || "unknown"
        }).where(eq(sharedData.dataType, dataType));
      } else {
        await db.insert(sharedData).values({
          dataType,
          data: jsonData,
          version: 1,
          updatedBy: deviceId || "unknown"
        });
      }
      res.json({ success: true, version: newVersion, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
    } catch (error) {
      console.error("Sync push error:", error);
      res.status(500).json({ error: "Failed to sync data" });
    }
  });
  const uploadsDir = path.resolve(process.cwd(), "uploads");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }
  });
  app2.post("/api/upload-image-form", upload.single("image"), async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "No image file provided" });
      }
      const ext = path.extname(file.originalname || ".jpg").replace(".", "") || "jpg";
      const safeFilename = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${ext}`;
      fs.writeFileSync(path.join(uploadsDir, safeFilename), file.buffer);
      const mimeMap = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp" };
      const mimeType = mimeMap[ext] || file.mimetype || "image/jpeg";
      const base64Data = `data:${mimeType};base64,${file.buffer.toString("base64")}`;
      try {
        const existing = await db.select().from(imageStore).where(eq(imageStore.filename, safeFilename)).limit(1);
        if (existing.length > 0) {
          await db.update(imageStore).set({ data: base64Data, mimeType }).where(eq(imageStore.filename, safeFilename));
        } else {
          await db.insert(imageStore).values({ filename: safeFilename, data: base64Data, mimeType });
        }
      } catch (dbErr) {
        console.log("Image DB store fallback to file only:", dbErr);
      }
      res.json({ success: true, imageUrl: `/api/images/${safeFilename}` });
    } catch (error) {
      console.error("Upload form error:", error);
      res.status(500).json({ error: "Upload failed" });
    }
  });
  app2.post("/api/upload-image", async (req, res) => {
    try {
      const { imageData, filename } = req.body;
      if (!imageData || !filename) {
        return res.status(400).json({ error: "imageData and filename required" });
      }
      const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
      const base64Data = imageData.replace(/^data:image\/\w+;base64,/, "");
      const buffer = Buffer.from(base64Data, "base64");
      if (buffer.length > 10 * 1024 * 1024) {
        return res.status(413).json({ error: "Image too large" });
      }
      fs.writeFileSync(path.join(uploadsDir, safeFilename), buffer);
      const ext = safeFilename.split(".").pop()?.toLowerCase() || "png";
      const mimeMap = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp" };
      const mimeType = mimeMap[ext] || "image/png";
      const fullBase64 = `data:${mimeType};base64,${base64Data}`;
      try {
        const existing = await db.select().from(imageStore).where(eq(imageStore.filename, safeFilename)).limit(1);
        if (existing.length > 0) {
          await db.update(imageStore).set({ data: fullBase64, mimeType }).where(eq(imageStore.filename, safeFilename));
        } else {
          await db.insert(imageStore).values({ filename: safeFilename, data: fullBase64, mimeType });
        }
      } catch (dbErr) {
        console.log("Image DB store fallback to file only:", dbErr);
      }
      const imageUrl = `/api/images/${safeFilename}`;
      res.json({ success: true, imageUrl });
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({ error: "Upload failed" });
    }
  });
  app2.get("/api/images/:filename", async (req, res) => {
    const safeFilename = req.params.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = path.join(uploadsDir, safeFilename);
    if (fs.existsSync(filePath)) {
      return res.sendFile(filePath);
    }
    try {
      const result = await db.select().from(imageStore).where(eq(imageStore.filename, safeFilename)).limit(1);
      if (result.length > 0) {
        const imgData = result[0].data;
        const matches = imgData.match(/^data:(.+);base64,(.+)$/);
        if (matches) {
          const mime = matches[1];
          const buffer = Buffer.from(matches[2], "base64");
          fs.writeFileSync(filePath, buffer);
          res.set("Content-Type", mime);
          res.set("Cache-Control", "public, max-age=31536000");
          return res.send(buffer);
        }
      }
    } catch {
    }
    res.status(404).json({ error: "Image not found" });
  });
  app2.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  const VERIFY_TOKEN = "riva_webhook_verify_2024";
  const PAGE_NAMES = {};
  const pageIdToToken = {};
  async function initPageTokenMapping() {
    const tokensStr = process.env.META_PAGE_TOKENS;
    if (!tokensStr) return;
    try {
      const tokens = JSON.parse(tokensStr);
      for (const [name, token] of Object.entries(tokens)) {
        try {
          const res = await fetch(`https://graph.facebook.com/me?fields=id,name&access_token=${token}`);
          const data = await res.json();
          if (data.id) {
            pageIdToToken[data.id] = token;
            PAGE_NAMES[data.id] = data.name || name;
            console.log(`Mapped page: ${data.name || name} (${data.id})`);
          }
        } catch (e) {
          console.log(`Failed to map token for ${name}:`, e);
        }
      }
    } catch {
    }
  }
  initPageTokenMapping();
  function getPageToken(pageId) {
    if (pageId && pageIdToToken[pageId]) {
      return pageIdToToken[pageId];
    }
    const tokensStr = process.env.META_PAGE_TOKENS;
    if (tokensStr) {
      try {
        const tokens = JSON.parse(tokensStr);
        const allTokens = Object.values(tokens);
        if (allTokens.length > 0) return allTokens[0];
      } catch {
      }
    }
    return process.env.META_PAGE_ACCESS_TOKEN || null;
  }
  function getAllPageTokens() {
    const tokensStr = process.env.META_PAGE_TOKENS;
    if (tokensStr) {
      try {
        const tokens = JSON.parse(tokensStr);
        return Object.entries(tokens).map(([name, token]) => ({ name, token }));
      } catch {
      }
    }
    const single = process.env.META_PAGE_ACCESS_TOKEN;
    if (single) return [{ name: "default", token: single }];
    return [];
  }
  app2.get("/api/webhook/messenger", (req, res) => {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];
    if (mode === "subscribe" && token === VERIFY_TOKEN) {
      console.log("Webhook verified for Messenger");
      return res.status(200).send(challenge);
    }
    res.sendStatus(403);
  });
  app2.post("/api/webhook/messenger", async (req, res) => {
    try {
      const body = req.body;
      console.log("Webhook POST received:", JSON.stringify(body).substring(0, 500));
      if (body.object !== "page" && body.object !== "instagram") {
        console.log("Webhook: Not a page/instagram object:", body.object);
        return res.sendStatus(404);
      }
      const platform = body.object === "instagram" ? "instagram" : "messenger";
      for (const entry of body.entry || []) {
        const entryPageId = entry.id;
        console.log("Processing entry from page:", entryPageId, "events:", (entry.messaging || []).length);
        for (const event of entry.messaging || []) {
          const senderId = event.sender?.id;
          if (!senderId) continue;
          const pageId = event.recipient?.id || entryPageId;
          const isFromPage = senderId === pageId;
          const actualSenderId = isFromPage ? event.recipient?.id : senderId;
          if (isFromPage) continue;
          let messageText = event.message?.text || null;
          let attachmentUrl = null;
          let attachmentType = null;
          if (event.message?.attachments?.length > 0) {
            const att = event.message.attachments[0];
            attachmentUrl = att.payload?.url || null;
            attachmentType = att.type || null;
          }
          if (!messageText && !attachmentUrl) continue;
          let conv = await db.select().from(messengerConversations).where(and(
            eq(messengerConversations.senderId, actualSenderId),
            eq(messengerConversations.platform, platform),
            eq(messengerConversations.pageId, pageId)
          )).limit(1);
          let convId;
          if (conv.length === 0) {
            let senderName = actualSenderId;
            let profilePic = null;
            const pageToken = getPageToken(pageId);
            if (pageToken) {
              try {
                const profileRes = await fetch(
                  `https://graph.facebook.com/${actualSenderId}?fields=name,profile_pic&access_token=${pageToken}`
                );
                const profile = await profileRes.json();
                if (profile.name) senderName = profile.name;
                if (profile.profile_pic) profilePic = profile.profile_pic;
              } catch {
              }
            }
            let pageName = PAGE_NAMES[pageId] || null;
            if (!pageName && pageToken) {
              try {
                const pageRes = await fetch(
                  `https://graph.facebook.com/${pageId}?fields=name&access_token=${pageToken}`
                );
                const pageInfo = await pageRes.json();
                if (pageInfo.name) {
                  pageName = pageInfo.name;
                  PAGE_NAMES[pageId] = pageName;
                }
              } catch {
              }
            }
            const inserted = await db.insert(messengerConversations).values({
              senderId: actualSenderId,
              senderName,
              senderProfilePic: profilePic,
              platform,
              pageId,
              pageName,
              lastMessage: messageText || `[${attachmentType}]`,
              unreadCount: 1
            }).returning({ id: messengerConversations.id });
            convId = inserted[0].id;
          } else {
            convId = conv[0].id;
            await db.update(messengerConversations).set({
              lastMessage: messageText || `[${attachmentType}]`,
              lastMessageAt: /* @__PURE__ */ new Date(),
              unreadCount: (conv[0].unreadCount || 0) + 1
            }).where(eq(messengerConversations.id, convId));
          }
          await db.insert(messengerMessages).values({
            conversationId: convId,
            senderId: actualSenderId,
            messageText,
            attachmentUrl,
            attachmentType,
            isFromPage: 0,
            mid: event.message?.mid || null
          });
        }
      }
      res.sendStatus(200);
    } catch (error) {
      console.error("Webhook error:", error);
      res.sendStatus(200);
    }
  });
  app2.get("/api/messenger/conversations", async (_req, res) => {
    try {
      const allConversations = [];
      const tokensStr = process.env.META_PAGE_TOKENS;
      if (!tokensStr) {
        return res.json({ success: true, conversations: [] });
      }
      const tokens = JSON.parse(tokensStr);
      const igAccounts = process.env.META_IG_ACCOUNTS ? JSON.parse(process.env.META_IG_ACCOUNTS) : {};
      const fetchPromises = Object.entries(tokens).map(async ([pageId, token]) => {
        const results = [];
        const pageName = PAGE_NAMES[pageId] || pageId;
        try {
          const convsRes = await fetch(
            `https://graph.facebook.com/${pageId}/conversations?fields=id,snippet,updated_time,participants,unread_count,message_count&limit=15&access_token=${token}`,
            { signal: AbortSignal.timeout(8e3) }
          );
          const convsData = await convsRes.json();
          if (convsData.data) {
            for (const conv of convsData.data) {
              const participant = conv.participants?.data?.find((p) => p.id !== pageId);
              results.push({
                id: conv.id,
                pageId,
                pageName,
                senderName: participant?.name || "Unknown",
                senderId: participant?.id || "",
                snippet: conv.snippet || "",
                updatedTime: conv.updated_time,
                unreadCount: conv.unread_count || 0,
                messageCount: conv.message_count || 0,
                platform: "messenger"
              });
            }
          }
        } catch (e) {
          console.log(`Messenger fetch failed for ${pageId}:`, e.message || e);
        }
        if (igAccounts[pageId]) {
          try {
            const igRes = await fetch(
              `https://graph.facebook.com/${pageId}/conversations?platform=instagram&fields=id,snippet,updated_time,participants,unread_count,message_count&limit=15&access_token=${token}`,
              { signal: AbortSignal.timeout(1e4) }
            );
            const igData = await igRes.json();
            if (igData.data) {
              for (const conv of igData.data) {
                const participant = conv.participants?.data?.find((p) => p.id !== pageId && p.id !== igAccounts[pageId]);
                results.push({
                  id: conv.id,
                  pageId,
                  pageName,
                  senderName: participant?.name || participant?.username || "Instagram User",
                  senderId: participant?.id || "",
                  snippet: conv.snippet || "",
                  updatedTime: conv.updated_time,
                  unreadCount: conv.unread_count || 0,
                  messageCount: conv.message_count || 0,
                  platform: "instagram"
                });
              }
            }
          } catch (e) {
            console.log(`Instagram fetch failed for ${pageId}:`, e.message || e);
          }
        }
        return results;
      });
      const allResults = await Promise.all(fetchPromises);
      for (const results of allResults) {
        allConversations.push(...results);
      }
      allConversations.sort((a, b) => new Date(b.updatedTime).getTime() - new Date(a.updatedTime).getTime());
      res.json({ success: true, conversations: allConversations });
    } catch (error) {
      console.error("Get conversations error:", error);
      res.status(500).json({ error: "Failed to get conversations" });
    }
  });
  app2.get("/api/messenger/messages/:conversationId", async (req, res) => {
    try {
      const convId = req.params.conversationId;
      const pageId = req.query.pageId;
      if (!pageId) {
        return res.status(400).json({ error: "pageId query parameter required" });
      }
      const tokensStr = process.env.META_PAGE_TOKENS;
      if (!tokensStr) {
        return res.json({ success: true, messages: [] });
      }
      const tokens = JSON.parse(tokensStr);
      const token = tokens[pageId];
      if (!token) {
        return res.status(400).json({ error: "No token for this page" });
      }
      const msgsRes = await fetch(
        `https://graph.facebook.com/${convId}/messages?fields=id,message,from,to,created_time,attachments&limit=50&access_token=${token}`
      );
      const msgsData = await msgsRes.json();
      const messages = (msgsData.data || []).map((msg) => ({
        id: msg.id,
        text: msg.message || "",
        senderId: msg.from?.id || "",
        senderName: msg.from?.name || "",
        isFromPage: msg.from?.id === pageId,
        timestamp: msg.created_time,
        attachments: msg.attachments?.data || []
      })).reverse();
      res.json({ success: true, messages });
    } catch (error) {
      console.error("Get messages error:", error);
      res.status(500).json({ error: "Failed to get messages" });
    }
  });
  app2.post("/api/messenger/send", async (req, res) => {
    try {
      const { recipientId, pageId, messageText } = req.body;
      if (!recipientId || !pageId || !messageText) {
        return res.status(400).json({ error: "recipientId, pageId, and messageText required" });
      }
      const tokensStr = process.env.META_PAGE_TOKENS;
      if (!tokensStr) {
        return res.status(500).json({ error: "Page tokens not configured" });
      }
      const tokens = JSON.parse(tokensStr);
      const token = tokens[pageId];
      if (!token) {
        return res.status(500).json({ error: "No token for this page" });
      }
      const apiUrl = `https://graph.facebook.com/v21.0/me/messages?access_token=${token}`;
      const sendRes = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient: { id: recipientId },
          message: { text: messageText }
        })
      });
      const sendResult = await sendRes.json();
      if (sendResult.error) {
        console.error("Meta send error:", sendResult.error);
        return res.status(400).json({ error: sendResult.error.message });
      }
      res.json({ success: true, messageId: sendResult.message_id });
    } catch (error) {
      console.error("Send message error:", error);
      res.status(500).json({ error: "Failed to send message" });
    }
  });
  const httpServer = createServer(app2);
  return httpServer;
}

// server/index.ts
import * as fs2 from "fs";
import * as path2 from "path";
var app = express();
var log = console.log;
function setupCors(app2) {
  app2.use((req, res, next) => {
    const origins = /* @__PURE__ */ new Set();
    if (process.env.REPLIT_DEV_DOMAIN) {
      origins.add(`https://${process.env.REPLIT_DEV_DOMAIN}`);
    }
    if (process.env.REPLIT_DOMAINS) {
      process.env.REPLIT_DOMAINS.split(",").forEach((d) => {
        origins.add(`https://${d.trim()}`);
      });
    }
    const origin = req.header("origin");
    const isLocalhost = origin?.startsWith("http://localhost:") || origin?.startsWith("http://127.0.0.1:");
    if (origin && (origins.has(origin) || isLocalhost)) {
      res.header("Access-Control-Allow-Origin", origin);
      res.header(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, DELETE, OPTIONS"
      );
      res.header("Access-Control-Allow-Headers", "Content-Type");
      res.header("Access-Control-Allow-Credentials", "true");
    }
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });
}
function setupBodyParsing(app2) {
  app2.use(
    express.json({
      limit: "50mb",
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      }
    })
  );
  app2.use(express.urlencoded({ extended: false, limit: "50mb" }));
}
function setupRequestLogging(app2) {
  app2.use((req, res, next) => {
    const start = Date.now();
    const path3 = req.path;
    let capturedJsonResponse = void 0;
    const originalResJson = res.json;
    res.json = function(bodyJson, ...args) {
      capturedJsonResponse = bodyJson;
      return originalResJson.apply(res, [bodyJson, ...args]);
    };
    res.on("finish", () => {
      if (!path3.startsWith("/api")) return;
      const duration = Date.now() - start;
      let logLine = `${req.method} ${path3} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "\u2026";
      }
      log(logLine);
    });
    next();
  });
}
function getAppName() {
  try {
    const appJsonPath = path2.resolve(process.cwd(), "app.json");
    const appJsonContent = fs2.readFileSync(appJsonPath, "utf-8");
    const appJson = JSON.parse(appJsonContent);
    return appJson.expo?.name || "App Landing Page";
  } catch {
    return "App Landing Page";
  }
}
function serveExpoManifest(platform, res) {
  const manifestPath = path2.resolve(
    process.cwd(),
    "static-build",
    platform,
    "manifest.json"
  );
  if (!fs2.existsSync(manifestPath)) {
    return res.status(404).json({ error: `Manifest not found for platform: ${platform}` });
  }
  res.setHeader("expo-protocol-version", "1");
  res.setHeader("expo-sfv-version", "0");
  res.setHeader("content-type", "application/json");
  const manifest = fs2.readFileSync(manifestPath, "utf-8");
  res.send(manifest);
}
function serveLandingPage({
  req,
  res,
  landingPageTemplate,
  appName
}) {
  const forwardedProto = req.header("x-forwarded-proto");
  const protocol = forwardedProto || req.protocol || "https";
  const forwardedHost = req.header("x-forwarded-host");
  const host = forwardedHost || req.get("host");
  const baseUrl = `${protocol}://${host}`;
  const expsUrl = `${host}`;
  log(`baseUrl`, baseUrl);
  log(`expsUrl`, expsUrl);
  const html = landingPageTemplate.replace(/BASE_URL_PLACEHOLDER/g, baseUrl).replace(/EXPS_URL_PLACEHOLDER/g, expsUrl).replace(/APP_NAME_PLACEHOLDER/g, appName);
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(200).send(html);
}
function configureExpoAndLanding(app2) {
  const templatePath = path2.resolve(
    process.cwd(),
    "server",
    "templates",
    "landing-page.html"
  );
  const landingPageTemplate = fs2.readFileSync(templatePath, "utf-8");
  const appName = getAppName();
  log("Serving static Expo files with dynamic manifest routing");
  app2.use((req, res, next) => {
    if (req.path.startsWith("/api")) {
      return next();
    }
    if (req.path !== "/" && req.path !== "/manifest") {
      return next();
    }
    const platform = req.header("expo-platform");
    if (platform && (platform === "ios" || platform === "android")) {
      return serveExpoManifest(platform, res);
    }
    if (req.path === "/") {
      return serveLandingPage({
        req,
        res,
        landingPageTemplate,
        appName
      });
    }
    next();
  });
  app2.get("/privacy-policy", (_req, res) => {
    const privacyPath = path2.resolve(process.cwd(), "server", "templates", "privacy-policy.html");
    if (fs2.existsSync(privacyPath)) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.sendFile(privacyPath);
    } else {
      res.status(404).send("Not found");
    }
  });
  app2.get("/icon.png", (_req, res) => {
    const iconPath = path2.resolve(process.cwd(), "assets", "images", "icon.png");
    if (fs2.existsSync(iconPath)) {
      res.sendFile(iconPath);
    } else {
      res.status(404).send("Not found");
    }
  });
  app2.use("/assets", express.static(path2.resolve(process.cwd(), "assets")));
  app2.use(express.static(path2.resolve(process.cwd(), "static-build")));
  log("Expo routing: Checking expo-platform header on / and /manifest");
}
function setupErrorHandler(app2) {
  app2.use((err, _req, res, next) => {
    const error = err;
    const status = error.status || error.statusCode || 500;
    const message = error.message || "Internal Server Error";
    console.error("Internal Server Error:", err);
    if (res.headersSent) {
      return next(err);
    }
    return res.status(status).json({ message });
  });
}
(async () => {
  setupCors(app);
  setupBodyParsing(app);
  setupRequestLogging(app);
  configureExpoAndLanding(app);
  const server = await registerRoutes(app);
  setupErrorHandler(app);
  const port = parseInt(process.env.PORT || "5000", 10);
  server.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true
    },
    () => {
      log(`express server serving on port ${port}`);
    }
  );
})();
