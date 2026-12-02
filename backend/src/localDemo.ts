import "dotenv/config";

const demoUri = process.env.DEMO_MONGODB_URI || "mongodb://127.0.0.1:27017/saumya_kapoor_demo";
const target = new URL(demoUri);
if (!["localhost", "127.0.0.1", "::1"].includes(target.hostname) || !target.pathname.toLowerCase().includes("demo")) {
  throw new Error("Local demo mode requires a localhost MongoDB URI with 'demo' in its database name.");
}

process.env.MONGODB_URI = demoUri;
process.env.LOCAL_DEMO_MODE = "true";
process.env.NODE_ENV = "development";
process.env.FRONTEND_ORIGINS = [...new Set([
  ...(process.env.FRONTEND_ORIGINS || "http://localhost:3000").split(",").map(origin => origin.trim()).filter(Boolean),
  "http://localhost:3001",
])].join(",");

async function startLocalDemo() {
  const { default: app } = await import("./server");
  const port = Number(process.env.PORT || 4000);
  app.listen(port, () => console.log(`Local demo API listening on ${port}`));
}

void startLocalDemo().catch((error: unknown) => {
  console.error("Could not start local demo API", error instanceof Error ? error.message : "Unexpected error");
  process.exitCode = 1;
});
