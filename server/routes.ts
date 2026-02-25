import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { createHash } from "crypto";
import { db } from "./db";
import { dataBackups } from "@shared/schema";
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

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  const httpServer = createServer(app);
  return httpServer;
}
