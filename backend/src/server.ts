import "dotenv/config";
import "express-async-errors";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import session from "express-session";
import MongoStore from "connect-mongo";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { connectDatabase } from "./config/database";
import { seedDefaultLocations } from "./config/seedLocations";
import { seedDemoListings } from "./config/seedDemoListings";
import { AdminUser } from "./models/AdminUser";
import publicRoutes from "./routes/public";
import authRoutes from "./routes/auth";
import adminUserRoutes from "./routes/adminUsers";
import listingRoutes from "./routes/listings";
import taxonomyRoutes from "./routes/taxonomy";
import { requireAdmin } from "./middleware/requireAdmin";
import articleRoutes from "./routes/articles";
import videoRoutes from "./routes/videos";
import reviewRoutes from "./routes/reviews";
import caseRoutes from "./routes/cases";
import { Article } from "./models/Article";
import { ProfessionalListing } from "./models/ProfessionalListing";
import { ModerationCase } from "./models/ModerationCase";
import { AuditEvent } from "./models/AuditEvent";
import mediaRoutes, { mediaDeliveryRouter } from "./routes/media";
import privacyRoutes from "./routes/privacy";
import { runRetentionSweep } from "./utils/retention";

const app = express();
const sessionSecret = process.env.SESSION_SECRET || "";
if (sessionSecret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");

const allowedOrigins = new Set(
  (process.env.FRONTEND_ORIGINS || process.env.FRONTEND_ORIGIN || "http://localhost:3000")
    .split(",").map((value) => value.trim()).filter(Boolean),
);
let bootstrapPromise: Promise<void> | null = null;

async function initializeDefaults() {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      await seedDefaultLocations();
      if (process.env.LOCAL_DEMO_MODE === "true") await seedDemoListings();
      const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      const password = process.env.ADMIN_PASSWORD;
      if (!email || !password) return;
      if (password.length < 14) throw new Error("ADMIN_PASSWORD must be at least 14 characters");
      if (await AdminUser.findOne({ email })) return;
      await AdminUser.create({ email, passwordHash: await bcrypt.hash(password, 12), role: "owner" });
      console.log(`Initial owner created for ${email}. Remove ADMIN_PASSWORD from environment now.`);
    })().catch((error) => {
      bootstrapPromise = null;
      throw error;
    });
  }
  await bootstrapPromise;
}

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({
  credentials: true,
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed"));
  },
}));
app.use(express.json({ limit: "1mb" }));

// Vercel Functions are ephemeral: establish/reuse MongoDB on each invocation, never start a listener.
app.use(async (_req, res, next) => {
  try {
    await connectDatabase();
    await initializeDefaults();
    next();
  } catch (error) {
    console.error("API initialization failed", error);
    res.status(503).json({ error: "Service temporarily unavailable" });
  }
});

app.use(session({
  name: "sk_admin",
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI, collectionName: "adminSessions", ttl: 28800 }),
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || process.env.VERCEL === "1",
    sameSite: "lax",
    maxAge: 28800000,
    path: "/",
  },
}));

app.use((req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    const origin = req.get("origin");
    if (!origin || !allowedOrigins.has(origin)) {
      return res.status(403).json({ error: "A valid same-origin request is required" });
    }
  }
  next();
});

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "saumya-kapoor-api" }));
app.get("/api/cron/retention", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.get("authorization") !== `Bearer ${secret}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  try {
    await runRetentionSweep();
    return res.json({ ok: true, job: "rejected-media-retention" });
  } catch (error) {
    console.error("Scheduled retention sweep failed", error);
    return res.status(500).json({ error: "Retention job failed" });
  }
});

app.use("/api/auth/login", rateLimit({ windowMs: 900000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false, message: { error: "Too many login attempts. Try again later." } }));
app.use("/api/auth/mfa/verify", rateLimit({ windowMs: 900000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false, message: { error: "Too many MFA attempts. Sign in again later." } }));
app.use("/api/public", publicRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin/users", adminUserRoutes);
app.use("/api/admin/media", rateLimit({ windowMs: 3600000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false, message: { error: "Upload/review rate limit reached. Try again later." } }), mediaRoutes);
app.use("/api/media", mediaDeliveryRouter);
app.use("/api/admin/listings", listingRoutes);
app.use("/api/admin/articles", articleRoutes);
app.use("/api/admin/videos", videoRoutes);
app.use("/api/admin/reviews", reviewRoutes);
app.use("/api/moderation/cases", rateLimit({ windowMs: 3600000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false }), caseRoutes);
app.use("/api/privacy/requests", privacyRoutes);
app.use("/api", taxonomyRoutes);

app.get("/api/admin/overview", requireAdmin, async (_req, res) => {
  const [published, pending, total, cases, articles, events] = await Promise.all([
    ProfessionalListing.countDocuments({ moderationStatus: "approved" }),
    ProfessionalListing.countDocuments({ moderationStatus: "pending_review" }),
    ProfessionalListing.countDocuments(),
    ModerationCase.countDocuments({ status: { $in: ["open", "in_review"] } }),
    Article.countDocuments({ status: "published" }),
    AuditEvent.countDocuments(),
  ]);
  res.json({ stats: { publishedListings: published, pendingListings: pending, totalListings: total, openCases: cases, publishedArticles: articles, auditEvents: events } });
});

app.get("/api/public/articles", async (_req, res) => {
  const items = await Article.find({ status: "published", publishedAt: { $lte: new Date() } })
    .select("title slug excerpt publishedAt updatedAt").sort({ publishedAt: -1 }).limit(30).lean();
  res.set("Cache-Control", "public, max-age=60, s-maxage=300");
  res.json({ items });
});
app.get("/api/public/articles/:slug", async (req, res) => {
  const item = await Article.findOne({ slug: req.params.slug, status: "published", publishedAt: { $lte: new Date() } })
    .select("title slug excerpt body publishedAt updatedAt").lean();
  if (!item) return res.status(404).json({ error: "Article not found" });
  res.set("Cache-Control", "public, max-age=60, s-maxage=300");
  res.json({ item });
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled API error", error);
  if (!res.headersSent) res.status(500).json({ error: "Internal server error" });
});

export default app;
