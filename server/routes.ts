import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { createHash } from "crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { db } from "./db";
import { dataBackups, sharedData } from "@shared/schema";
import { eq, desc } from "drizzle-orm";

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

      const imageUrl = `/api/images/${safeFilename}`;
      res.json({ success: true, imageUrl });
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({ error: "Upload failed" });
    }
  });

  app.get("/api/images/:filename", (req, res) => {
    const safeFilename = req.params.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = path.join(uploadsDir, safeFilename);
    if (fs.existsSync(filePath)) {
      res.sendFile(filePath);
    } else {
      res.status(404).json({ error: "Image not found" });
    }
  });

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  const httpServer = createServer(app);
  return httpServer;
}
