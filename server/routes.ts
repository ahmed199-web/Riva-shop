import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { createHash } from "crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import multer from "multer";
import { db } from "./db";
import { dataBackups, sharedData, messengerConversations, messengerMessages, imageStore } from "@shared/schema";
import { eq, desc, and } from "drizzle-orm";

function generateDeviceToken(deviceId: string): string {
  const secret = process.env.SESSION_SECRET || "riva_backup_secret_2024";
  return createHash("sha256").update(deviceId + secret).digest("hex").substring(0, 32);
}

function validateDeviceAuth(deviceId: string, token: string): boolean {
  return generateDeviceToken(deviceId) === token;
}

export async function registerRoutes(app: Express): Promise<Server> {
  app.get("/api/device-token/:deviceId", (req, res) => {
    const { deviceId } = req.params;
    if (!deviceId || deviceId.length < 10) {
      return res.status(400).json({ error: "Invalid deviceId" });
    }
    const token = generateDeviceToken(deviceId);
    res.json({ token });
  });

  app.post("/api/backup", async (req, res) => {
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
        staffMembers: Array.isArray(staffMembers) ? staffMembers : [],
      });

      if (backupData.length > 10 * 1024 * 1024) {
        return res.status(413).json({ error: "Backup data too large" });
      }

      const existing = await db.select().from(dataBackups).where(eq(dataBackups.deviceId, deviceId)).limit(1);

      if (existing.length > 0) {
        await db.update(dataBackups)
          .set({ data: backupData, updatedAt: new Date() })
          .where(eq(dataBackups.deviceId, deviceId));
      } else {
        await db.insert(dataBackups).values({
          deviceId,
          data: backupData,
        });
      }

      res.json({ success: true, timestamp: new Date().toISOString() });
    } catch (error) {
      console.error("Backup error:", error);
      res.status(500).json({ error: "Backup failed" });
    }
  });

  app.get("/api/backup/:deviceId", async (req, res) => {
    try {
      const { deviceId } = req.params;
      const token = req.headers["x-device-token"] as string;
      if (!token || !validateDeviceAuth(deviceId, token)) {
        return res.status(403).json({ error: "Invalid token" });
      }

      const result = await db.select().from(dataBackups)
        .where(eq(dataBackups.deviceId, deviceId))
        .orderBy(desc(dataBackups.updatedAt))
        .limit(1);

      if (result.length === 0) {
        return res.status(404).json({ error: "No backup found" });
      }

      const data = JSON.parse(result[0].data);
      res.json({
        success: true,
        data,
        lastBackup: result[0].updatedAt?.toISOString(),
      });
    } catch (error) {
      console.error("Restore error:", error);
      res.status(500).json({ error: "Restore failed" });
    }
  });

  // === SHARED SYNC ENDPOINTS ===

  app.get("/api/sync/version", async (_req, res) => {
    try {
      const rows = await db.select({
        dataType: sharedData.dataType,
        version: sharedData.version,
        updatedAt: sharedData.updatedAt,
      }).from(sharedData);

      const versions: Record<string, { version: number; updatedAt: string }> = {};
      for (const row of rows) {
        versions[row.dataType] = {
          version: row.version,
          updatedAt: row.updatedAt?.toISOString() || "",
        };
      }
      res.json({ success: true, versions });
    } catch (error) {
      console.error("Sync version error:", error);
      res.status(500).json({ error: "Failed to get versions" });
    }
  });

  app.get("/api/sync/:dataType", async (req, res) => {
    try {
      const { dataType } = req.params;
      const validTypes = ["orders", "directSales", "reservedProducts", "staffMembers", "trackedOrders", "stories"];
      if (!validTypes.includes(dataType)) {
        return res.status(400).json({ error: "Invalid data type" });
      }

      const result = await db.select().from(sharedData)
        .where(eq(sharedData.dataType, dataType))
        .limit(1);

      if (result.length === 0) {
        return res.json({ success: true, data: [], version: 0 });
      }

      const data = JSON.parse(result[0].data);
      res.json({
        success: true,
        data,
        version: result[0].version,
        updatedAt: result[0].updatedAt?.toISOString(),
      });
    } catch (error) {
      console.error("Sync fetch error:", error);
      res.status(500).json({ error: "Failed to fetch data" });
    }
  });

  app.post("/api/order-sequence/next", async (req, res) => {
    try {
      const seqType = "orderSequence";
      const existing = await db.select().from(sharedData)
        .where(eq(sharedData.dataType, seqType))
        .limit(1);

      let nextSeq = 1;

      if (existing.length > 0) {
        nextSeq = existing[0].version + 1;
        await db.update(sharedData)
          .set({
            data: JSON.stringify({ sequence: nextSeq }),
            version: nextSeq,
            updatedAt: new Date(),
            updatedBy: req.body.deviceId || "unknown",
          })
          .where(eq(sharedData.dataType, seqType));
      } else {
        const ordersRow = await db.select().from(sharedData)
          .where(eq(sharedData.dataType, "orders"))
          .limit(1);

        if (ordersRow.length > 0) {
          try {
            const orders = JSON.parse(ordersRow[0].data);
            if (Array.isArray(orders) && orders.length > 0) {
              const maxNum = Math.max(...orders.map((o: any) => o.orderNumber || 0));
              nextSeq = maxNum + 1;
            }
          } catch {}
        }

        await db.insert(sharedData).values({
          dataType: seqType,
          data: JSON.stringify({ sequence: nextSeq }),
          version: nextSeq,
          updatedBy: req.body.deviceId || "unknown",
        });
      }

      res.json({ success: true, sequence: nextSeq });
    } catch (error) {
      console.error("Order sequence error:", error);
      res.status(500).json({ error: "Failed to get next sequence" });
    }
  });

  app.post("/api/sync/:dataType", async (req, res) => {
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

      const existing = await db.select().from(sharedData)
        .where(eq(sharedData.dataType, dataType))
        .limit(1);

      let newVersion = 1;

      if (existing.length > 0) {
        newVersion = existing[0].version + 1;
        await db.update(sharedData)
          .set({
            data: jsonData,
            version: newVersion,
            updatedAt: new Date(),
            updatedBy: deviceId || "unknown",
          })
          .where(eq(sharedData.dataType, dataType));
      } else {
        await db.insert(sharedData).values({
          dataType,
          data: jsonData,
          version: 1,
          updatedBy: deviceId || "unknown",
        });
      }

      res.json({ success: true, version: newVersion, timestamp: new Date().toISOString() });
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
    limits: { fileSize: 10 * 1024 * 1024 },
  });

  app.post("/api/upload-image-form", upload.single("image"), async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "No image file provided" });
      }
      const ext = path.extname(file.originalname || ".jpg").replace(".", "") || "jpg";
      const safeFilename = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${ext}`;
      
      fs.writeFileSync(path.join(uploadsDir, safeFilename), file.buffer);

      const mimeMap: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp" };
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

  app.post("/api/upload-image", async (req, res) => {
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
      const mimeMap: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp" };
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

  app.get("/api/images/:filename", async (req, res) => {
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
    } catch {}

    res.status(404).json({ error: "Image not found" });
  });

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  const VERIFY_TOKEN = "riva_webhook_verify_2024";

  const PAGE_NAMES: Record<string, string> = {};

  const pageIdToToken: Record<string, string> = {};

  async function initPageTokenMapping() {
    const tokensStr = process.env.META_PAGE_TOKENS;
    if (!tokensStr) return;
    try {
      const tokens = JSON.parse(tokensStr);
      for (const [name, token] of Object.entries(tokens)) {
        try {
          const res = await fetch(`https://graph.facebook.com/me?fields=id,name&access_token=${token}`);
          const data = await res.json() as any;
          if (data.id) {
            pageIdToToken[data.id] = token as string;
            PAGE_NAMES[data.id] = data.name || name;
            console.log(`Mapped page: ${data.name || name} (${data.id})`);
          }
        } catch (e) {
          console.log(`Failed to map token for ${name}:`, e);
        }
      }
    } catch {}
  }

  initPageTokenMapping();

  function getPageToken(pageId?: string): string | null {
    if (pageId && pageIdToToken[pageId]) {
      return pageIdToToken[pageId];
    }
    const tokensStr = process.env.META_PAGE_TOKENS;
    if (tokensStr) {
      try {
        const tokens = JSON.parse(tokensStr);
        const allTokens = Object.values(tokens) as string[];
        if (allTokens.length > 0) return allTokens[0];
      } catch {}
    }
    return process.env.META_PAGE_ACCESS_TOKEN || null;
  }

  function getAllPageTokens(): { name: string; token: string }[] {
    const tokensStr = process.env.META_PAGE_TOKENS;
    if (tokensStr) {
      try {
        const tokens = JSON.parse(tokensStr);
        return Object.entries(tokens).map(([name, token]) => ({ name, token: token as string }));
      } catch {}
    }
    const single = process.env.META_PAGE_ACCESS_TOKEN;
    if (single) return [{ name: "default", token: single }];
    return [];
  }

  app.get("/api/webhook/messenger", (req, res) => {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (mode === "subscribe" && token === VERIFY_TOKEN) {
      console.log("Webhook verified for Messenger");
      return res.status(200).send(challenge);
    }
    res.sendStatus(403);
  });

  app.post("/api/webhook/messenger", async (req, res) => {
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

          let conv = await db.select().from(messengerConversations)
            .where(and(
              eq(messengerConversations.senderId, actualSenderId),
              eq(messengerConversations.platform, platform),
              eq(messengerConversations.pageId, pageId)
            ))
            .limit(1);

          let convId: number;

          if (conv.length === 0) {
            let senderName = actualSenderId;
            let profilePic = null;

            const pageToken = getPageToken(pageId);
            if (pageToken) {
              try {
                const profileRes = await fetch(
                  `https://graph.facebook.com/${actualSenderId}?fields=name,profile_pic&access_token=${pageToken}`
                );
                const profile = await profileRes.json() as any;
                if (profile.name) senderName = profile.name;
                if (profile.profile_pic) profilePic = profile.profile_pic;
              } catch {}
            }

            let pageName = PAGE_NAMES[pageId] || null;
            if (!pageName && pageToken) {
              try {
                const pageRes = await fetch(
                  `https://graph.facebook.com/${pageId}?fields=name&access_token=${pageToken}`
                );
                const pageInfo = await pageRes.json() as any;
                if (pageInfo.name) {
                  pageName = pageInfo.name;
                  PAGE_NAMES[pageId] = pageName;
                }
              } catch {}
            }

            const inserted = await db.insert(messengerConversations).values({
              senderId: actualSenderId,
              senderName,
              senderProfilePic: profilePic,
              platform,
              pageId,
              pageName,
              lastMessage: messageText || `[${attachmentType}]`,
              unreadCount: 1,
            }).returning({ id: messengerConversations.id });
            convId = inserted[0].id;
          } else {
            convId = conv[0].id;
            await db.update(messengerConversations)
              .set({
                lastMessage: messageText || `[${attachmentType}]`,
                lastMessageAt: new Date(),
                unreadCount: (conv[0].unreadCount || 0) + 1,
              })
              .where(eq(messengerConversations.id, convId));
          }

          await db.insert(messengerMessages).values({
            conversationId: convId,
            senderId: actualSenderId,
            messageText,
            attachmentUrl,
            attachmentType,
            isFromPage: 0,
            mid: event.message?.mid || null,
          });
        }
      }

      res.sendStatus(200);
    } catch (error) {
      console.error("Webhook error:", error);
      res.sendStatus(200);
    }
  });

  app.get("/api/messenger/conversations", async (_req, res) => {
    try {
      const allConversations: any[] = [];
      const tokensStr = process.env.META_PAGE_TOKENS;
      if (!tokensStr) {
        return res.json({ success: true, conversations: [] });
      }
      const tokens = JSON.parse(tokensStr);
      const igAccounts = process.env.META_IG_ACCOUNTS ? JSON.parse(process.env.META_IG_ACCOUNTS) : {};
      
      const fetchPromises = Object.entries(tokens).map(async ([pageId, token]) => {
        const results: any[] = [];
        const pageName = PAGE_NAMES[pageId] || pageId;
        
        try {
          const convsRes = await fetch(
            `https://graph.facebook.com/${pageId}/conversations?fields=id,snippet,updated_time,participants,unread_count,message_count&limit=15&access_token=${token}`,
            { signal: AbortSignal.timeout(8000) }
          );
          const convsData = await convsRes.json() as any;
          if (convsData.data) {
            for (const conv of convsData.data) {
              const participant = conv.participants?.data?.find((p: any) => p.id !== pageId);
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
                platform: "messenger",
              });
            }
          }
        } catch (e: any) {
          console.log(`Messenger fetch failed for ${pageId}:`, e.message || e);
        }

        if (igAccounts[pageId]) {
          try {
            const igRes = await fetch(
              `https://graph.facebook.com/${pageId}/conversations?platform=instagram&fields=id,snippet,updated_time,participants,unread_count,message_count&limit=15&access_token=${token}`,
              { signal: AbortSignal.timeout(10000) }
            );
            const igData = await igRes.json() as any;
            if (igData.data) {
              for (const conv of igData.data) {
                const participant = conv.participants?.data?.find((p: any) => p.id !== pageId && p.id !== igAccounts[pageId]);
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
                  platform: "instagram",
                });
              }
            }
          } catch (e: any) {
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

  app.get("/api/messenger/messages/:conversationId", async (req, res) => {
    try {
      const convId = req.params.conversationId;
      const pageId = req.query.pageId as string;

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
      const msgsData = await msgsRes.json() as any;

      const messages = (msgsData.data || []).map((msg: any) => ({
        id: msg.id,
        text: msg.message || "",
        senderId: msg.from?.id || "",
        senderName: msg.from?.name || "",
        isFromPage: msg.from?.id === pageId,
        timestamp: msg.created_time,
        attachments: msg.attachments?.data || [],
      })).reverse();

      res.json({ success: true, messages });
    } catch (error) {
      console.error("Get messages error:", error);
      res.status(500).json({ error: "Failed to get messages" });
    }
  });

  app.post("/api/messenger/send", async (req, res) => {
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
          message: { text: messageText },
        }),
      });

      const sendResult = await sendRes.json() as any;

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

  const httpServer = createServer(app);
  return httpServer;
}
