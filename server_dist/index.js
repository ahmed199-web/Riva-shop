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

// server/db.ts
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

// shared/schema.ts
var schema_exports = {};
__export(schema_exports, {
  dataBackups: () => dataBackups,
  insertUserSchema: () => insertUserSchema,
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
import { eq, desc } from "drizzle-orm";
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
      const validTypes = ["orders", "directSales", "reservedProducts", "staffMembers", "trackedOrders"];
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
  app2.post("/api/sync/:dataType", async (req, res) => {
    try {
      const { dataType } = req.params;
      const validTypes = ["orders", "directSales", "reservedProducts", "staffMembers", "trackedOrders"];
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
  app2.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  const httpServer = createServer(app2);
  return httpServer;
}

// server/index.ts
import * as fs from "fs";
import * as path from "path";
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
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      }
    })
  );
  app2.use(express.urlencoded({ extended: false }));
}
function setupRequestLogging(app2) {
  app2.use((req, res, next) => {
    const start = Date.now();
    const path2 = req.path;
    let capturedJsonResponse = void 0;
    const originalResJson = res.json;
    res.json = function(bodyJson, ...args) {
      capturedJsonResponse = bodyJson;
      return originalResJson.apply(res, [bodyJson, ...args]);
    };
    res.on("finish", () => {
      if (!path2.startsWith("/api")) return;
      const duration = Date.now() - start;
      let logLine = `${req.method} ${path2} ${res.statusCode} in ${duration}ms`;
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
    const appJsonPath = path.resolve(process.cwd(), "app.json");
    const appJsonContent = fs.readFileSync(appJsonPath, "utf-8");
    const appJson = JSON.parse(appJsonContent);
    return appJson.expo?.name || "App Landing Page";
  } catch {
    return "App Landing Page";
  }
}
function serveExpoManifest(platform, res) {
  const manifestPath = path.resolve(
    process.cwd(),
    "static-build",
    platform,
    "manifest.json"
  );
  if (!fs.existsSync(manifestPath)) {
    return res.status(404).json({ error: `Manifest not found for platform: ${platform}` });
  }
  res.setHeader("expo-protocol-version", "1");
  res.setHeader("expo-sfv-version", "0");
  res.setHeader("content-type", "application/json");
  const manifest = fs.readFileSync(manifestPath, "utf-8");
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
  const templatePath = path.resolve(
    process.cwd(),
    "server",
    "templates",
    "landing-page.html"
  );
  const landingPageTemplate = fs.readFileSync(templatePath, "utf-8");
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
    const privacyPath = path.resolve(process.cwd(), "server", "templates", "privacy-policy.html");
    if (fs.existsSync(privacyPath)) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.sendFile(privacyPath);
    } else {
      res.status(404).send("Not found");
    }
  });
  app2.get("/icon.png", (_req, res) => {
    const iconPath = path.resolve(process.cwd(), "assets", "images", "icon.png");
    if (fs.existsSync(iconPath)) {
      res.sendFile(iconPath);
    } else {
      res.status(404).send("Not found");
    }
  });
  app2.use("/assets", express.static(path.resolve(process.cwd(), "assets")));
  app2.use(express.static(path.resolve(process.cwd(), "static-build")));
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
