import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import * as Sentry from "@sentry/node";
import { Counter, Histogram, Registry, collectDefaultMetrics } from "prom-client";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { connectDatabase, closeDatabase, getDatabase } from "./src/core/database.js";
import { closeRedis, connectRedis, redisClient } from "./src/core/redis.js";
import { requireUser } from "./src/middleware/auth.js";
import { csrfProtection, generateCsrfToken } from "./src/middleware/csrf.js";
import { rateLimit } from "./src/middleware/rate-limit.js";
import { sermonsRouter } from "./src/api/sermons.js";
import { prayersRouter } from "./src/api/prayers.js";
import { reflectionsRouter } from "./src/api/reflections.js";
import { authRouter } from "./src/api/auth.js";
import { authPasswordRouter } from "./src/api/auth-password.js";
import { usersRouter } from "./src/api/users.js";
import { bibleRouter } from "./src/api/bible.js";
import { textToolsRouter } from "./src/api/text-tools.js";
import { affirmationsRouter } from "./src/api/affirmations.js";
import { backupRouter } from "./src/api/backup.js";
import { createPeerHealthMonitor } from "./src/services/peer-health-monitor.js";

if (!process.env.JWT_SECRET_KEY) {
  throw new Error("JWT_SECRET_KEY environment variable is required");
}

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    tracesSampleRate: 0.1,
    environment: process.env.ENVIRONMENT
  });
}

export const app = express();
const metricsRegistry = new Registry();
collectDefaultMetrics({ register: metricsRegistry });
const requestCount = new Counter({
  name: "sanctuary_requests_total",
  help: "Total HTTP requests",
  labelNames: ["method", "endpoint", "status_code"],
  registers: [metricsRegistry]
});
const requestDuration = new Histogram({
  name: "sanctuary_request_duration_seconds",
  help: "HTTP request latency",
  labelNames: ["method", "endpoint"],
  registers: [metricsRegistry]
});
const allowedOrigins = (process.env.ALLOWED_ORIGINS || process.env.CORS_ORIGINS ||
  "http://localhost:3000,http://localhost:8081")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const aiMlServiceUrl = process.env.AI_ML_SERVICE_URL || "http://localhost:8001";
const aiMlPeerMonitor = createPeerHealthMonitor({
  peerName: "AI/ML service",
  url: aiMlServiceUrl,
  healthPath: "/health/ready"
});

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Authorization", "Content-Type", "X-CSRF-Token"]
}));
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());
app.use((req, res, next) => {
  const startedAt = process.hrtime.bigint();
  res.once("finish", () => {
    const endpoint = req.path;
    requestCount.inc({
      method: req.method,
      endpoint,
      status_code: String(res.statusCode)
    });
    requestDuration.observe(
      { method: req.method, endpoint },
      Number(process.hrtime.bigint() - startedAt) / 1e9
    );
  });
  next();
});
app.use(rateLimit);
app.use(csrfProtection);

app.get("/", (_req, res) => {
  res.json({ message: "Sanctuary API", version: "1.0.0", status: "running" });
});

app.get("/health/live", (_req, res) => {
  res.json({ status: "live" });
});

app.get("/health", async (_req, res) => {
  let database = "disconnected";
  let cache = "disconnected";
  const peer = aiMlPeerMonitor.getState();
  const aiMlService = peer.status === "connected" ? "connected" : "disconnected";
  try {
    
    await getDatabase().command({ ping: 1 });
    database = "connected";
  } catch (error) {
    console.error("MongoDB health check failed:", error);
  }
  try {
    await redisClient.ping();
    cache = "connected";
  } catch (error) {
    console.error("Redis health check failed:", error);
  }
  const healthy = database === "connected" && cache === "connected" && aiMlService === "connected";
  res.status(healthy ? 200 : 503).json({
    status: healthy ? "healthy" : "degraded",
    database,
    cache,
    ai_ml: aiMlService,
    ai_ml_error: peer.error
  });
});

app.get("/metrics", async (_req, res, next) => {
  try {
    res.set("Content-Type", metricsRegistry.contentType);
    return res.send(await metricsRegistry.metrics());
  } catch (error) {
    return next(error);
  }
});

app.get("/api/auth/csrf-token", (req, res) => {
  const token = generateCsrfToken();
  res.cookie("csrf_token", token, {
    httpOnly: false,
    sameSite: "strict",
    secure: process.env.ENVIRONMENT === "production"
  });
  res.json({ csrf_token: token });
});

app.use("/api/auth", authRouter);
app.use("/api/auth", authPasswordRouter);
app.use("/api/users", usersRouter);
app.use("/api/sermons", requireUser, sermonsRouter);
app.use("/api/prayers", requireUser, prayersRouter);
app.use("/api/reflections", requireUser, reflectionsRouter);
app.use("/api/bible", bibleRouter);
app.use("/api/text", textToolsRouter);
app.use("/api/affirmations", affirmationsRouter);
app.use("/api/backup", backupRouter);

app.use((error, req, res, _next) => {
  console.error("Unhandled API error:", error);
  Sentry.captureException(error);
  if (res.headersSent) return;
  const status = error.code === "LIMIT_FILE_SIZE"
    ? 400
    : Number.isInteger(error.status) && error.status >= 400 && error.status < 500
    ? error.status
    : 500;
  const detail = status === 500 ? "Internal server error" : error.message;
  res.status(status).json({ detail });
});

async function start() {
  await connectDatabase();
  await connectRedis();
  const port = Number(process.env.PORT || 8000);
  const server = app.listen(port, process.env.HOST || "0.0.0.0", () => {
    console.info(`Sanctuary Backend API listening on port ${port}`);
    aiMlPeerMonitor.start();
  });

  const shutdown = async () => {
    aiMlPeerMonitor.stop();
    server.close(async () => {
      await Promise.all([closeDatabase(), closeRedis()]);
      process.exit(0);
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start().catch((error) => {
    console.error("Backend startup failed:", error);
    process.exitCode = 1;
  });
}
