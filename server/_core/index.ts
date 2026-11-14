import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { registerStorageProxy } from "./storageProxy";
import { createContext } from "./context";
import { isConfiguredAdmin } from "./trpc";
import { sdk } from "./sdk";
import { clearLocalSession, configuredLocalAdmin, issueLocalSession, localAdminFromRequest } from "./localAuth";
import { serveStatic, setupVite } from "./vite";

if (!process.env.NODE_ENV) {
  const lifecycleEvent = (process.env.npm_lifecycle_event ?? "").toLowerCase();
  const isWatchRun = process.argv.some(arg => arg === "watch" || arg === "--watch" || arg.toLowerCase() === "watch" || arg.includes("tsx-watch")) || lifecycleEvent === "dev" || lifecycleEvent === "develop";
  process.env.NODE_ENV = isWatchRun ? "development" : "production";
}

const mediaUploadTypes: Record<string, { extension: string; maxBytes: number }> = {
  "image/jpeg": { extension: "jpg", maxBytes: 15 * 1024 * 1024 },
  "image/png": { extension: "png", maxBytes: 15 * 1024 * 1024 },
  "image/webp": { extension: "webp", maxBytes: 15 * 1024 * 1024 },
  "image/gif": { extension: "gif", maxBytes: 15 * 1024 * 1024 },
  "video/mp4": { extension: "mp4", maxBytes: 80 * 1024 * 1024 },
  "video/webm": { extension: "webm", maxBytes: 80 * 1024 * 1024 },
};

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.post("/api/admin/login", (req, res) => {
    const username = process.env.ADMIN_USERNAME || "admin";
    const password = process.env.ADMIN_PASSWORD || "";
    const suppliedUsername = typeof req.body?.username === "string" ? req.body.username : "";
    const supplied = typeof req.body?.password === "string" ? req.body.password : "";
    const expectedUser = Buffer.from(username);
    const receivedUser = Buffer.from(suppliedUsername);
    const a = Buffer.from(password);
    const b = Buffer.from(supplied);
    const usernameMatches = expectedUser.length === receivedUser.length && timingSafeEqual(expectedUser, receivedUser);
    const passwordMatches = a.length === b.length && timingSafeEqual(a, b);
    if (!configuredLocalAdmin() || !usernameMatches || !passwordMatches) {
      res.status(401).json({ error: "Parol noto‘g‘ri yoki admin paroli sozlanmagan." });
      return;
    }
    issueLocalSession(res, req);
    res.json({ success: true });
  });
  app.use("/uploads", express.static(path.resolve("uploads"), { fallthrough: false, maxAge: "1d" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  registerOAuthRoutes(app);
  registerStorageProxy(app);
  app.put(
    "/api/media/upload",
    async (req, res, next) => {
      try {
        const user = localAdminFromRequest(req) ?? await sdk.authenticateRequest(req);
        if (!isConfiguredAdmin(user)) {
          res.status(403).json({ error: "Faqat ruxsatli admin media yuklay oladi." });
          return;
        }
        const transportType = (req.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
        if (transportType !== "application/octet-stream") {
          res.status(415).json({ error: "Fayl formati noto‘g‘ri." });
          return;
        }
        const contentType = (req.get("x-upload-content-type") ?? "").trim().toLowerCase();
        const media = mediaUploadTypes[contentType];
        if (!media) {
          res.status(415).json({ error: "Faqat qo‘llab-quvvatlanadigan rasm yoki video fayl yuklanadi." });
          return;
        }
        const contentLength = req.get("content-length");
        const declaredSize = contentLength ? Number(contentLength) : undefined;
        if (declaredSize !== undefined && (!Number.isSafeInteger(declaredSize) || declaredSize <= 0)) {
          res.status(400).json({ error: "Fayl hajmi noto‘g‘ri." });
          return;
        }
        if (declaredSize !== undefined && declaredSize > media.maxBytes) {
          res.status(413).json({ error: contentType.startsWith("video/") ? "Video hajmi 80 MB dan oshmasin." : "Rasm hajmi 15 MB dan oshmasin." });
          return;
        }
        next();
      } catch {
        res.status(401).json({ error: "Admin hisobiga qayta kiring va yuklashni takrorlang." });
      }
    },
    express.raw({ type: "application/octet-stream", limit: "80mb" }),
    async (req, res) => {
      const contentType = (req.get("x-upload-content-type") ?? "").trim().toLowerCase();
      const media = mediaUploadTypes[contentType];
      const bytes = req.body;
      if (!media || !Buffer.isBuffer(bytes) || bytes.length === 0) {
        res.status(400).json({ error: "Yuklash uchun fayl topilmadi." });
        return;
      }
      if (bytes.length > media.maxBytes) {
        res.status(413).json({ error: contentType.startsWith("video/") ? "Video hajmi 80 MB dan oshmasin." : "Rasm hajmi 15 MB dan oshmasin." });
        return;
      }
      try {
        const directory = path.resolve("uploads");
        await mkdir(directory, { recursive: true });
        const filename = `${randomUUID()}.${media.extension}`;
        await writeFile(path.join(directory, filename), bytes, { flag: "wx" });
        res.status(201).json({ url: `/uploads/${filename}` });
      } catch (error) {
        console.error("[MediaUpload] Storage transfer failed:", error instanceof Error ? error.message : "unknown error");
        res.status(502).json({ error: "Faylni himoyalangan omborga saqlash amalga oshmadi. Birozdan so‘ng qayta urinib ko‘ring." });
      }
    },
  );
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const requestedPort = Number(process.env.PORT || "3000");
  const portsToTry = Number.isInteger(requestedPort) && requestedPort > 0 && requestedPort < 65536
    ? [requestedPort, requestedPort + 1, requestedPort + 2, requestedPort + 3, requestedPort + 4]
    : [3000, 3001, 3002, 3003, 3004];

  const listenOnPort = (port: number, index = 0) => {
    server.once("error", error => {
      if (error && ("code" in error) && error.code === "EADDRINUSE" && index < portsToTry.length - 1) {
        console.warn(`Port ${port} is busy, retrying on ${portsToTry[index + 1]}...`);
        listenOnPort(portsToTry[index + 1], index + 1);
        return;
      }
      console.error("Server failed:", error.message);
      process.exit(1);
    });

    server.listen(port, "0.0.0.0", () => {
      console.log(`Server listening on port ${port}`);
    });
  };

  listenOnPort(portsToTry[0]);
}

startServer().catch(error => { console.error(error); process.exit(1); });
