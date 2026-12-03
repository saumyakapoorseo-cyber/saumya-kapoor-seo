import "express-async-errors";
import express from "express";
import helmet from "helmet";
import { connectDatabase } from "./config/database";
import { seedDefaultLocations } from "./config/seedLocations";
import { rateLimit } from "express-rate-limit";
import publicRoutes from "./routes/public";
import privacyRoutes from "./routes/privacy";
import caseRoutes from "./routes/cases";
import { mediaDeliveryRouter } from "./routes/media";
import { videoDeliveryRouter } from "./routes/videos";
import { Article } from "./models/Article";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet());
app.use(express.json({ limit: "1mb" }));

// Liveness remains available even while MongoDB is connecting or misconfigured.
app.get("/api/health", (_req, res) => res.json({ ok: true, service: "saumya-kapoor-api" }));

let initialization: Promise<void> | null = null;
app.use(async (_req, res, next) => {
  try {
    if (!initialization) {
      initialization = connectDatabase().then(async () => {
        await seedDefaultLocations();
        if (process.env.LOCAL_DEMO_MODE === "true") {
          const { seedDemoListings } = await import("./config/seedDemoListings");
          await seedDemoListings();
        }
      }).catch(error => {
        initialization = null;
        throw error;
      });
    }
    await initialization;
    next();
  } catch (error) {
    console.error("API initialization failed", error);
    res.status(503).json({ error: "Service temporarily unavailable" });
  }
});

app.use("/api/public", publicRoutes);
app.use("/api/privacy/requests", rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: "draft-7", legacyHeaders: false }), privacyRoutes);
app.use("/api/public/cases", rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: "draft-7", legacyHeaders: false }), caseRoutes);
app.use("/api/media", mediaDeliveryRouter);
app.use("/api/videos", videoDeliveryRouter);

app.get("/api/public/articles", async (_req, res) => {
  const items = await Article.find({})
    .select("title slug excerpt publishedAt updatedAt createdAt").sort({ publishedAt: -1, createdAt: -1 }).limit(30).lean();
  res.set("Cache-Control", "public, max-age=60, s-maxage=300");
  res.json({ items: items.map(item => ({ ...item, publishedAt: item.publishedAt || item.createdAt })) });
});
app.get("/api/public/articles/:slug", async (req, res) => {
  const item: any = await Article.findOne({ slug: req.params.slug })
    .select("title slug excerpt body publishedAt updatedAt createdAt").lean();
  if (!item) return res.status(404).json({ error: "Article not found" });
  res.set("Cache-Control", "public, max-age=60, s-maxage=300");
  res.json({ item: { ...item, publishedAt: item.publishedAt || item.createdAt } });
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled API error", error);
  if (!res.headersSent) res.status(500).json({ error: "Internal server error" });
});

export default app;
// The backend package compiles as CommonJS. Expose the Express instance
// directly for Vercel's CommonJS Express function loader as well.
module.exports = app;
