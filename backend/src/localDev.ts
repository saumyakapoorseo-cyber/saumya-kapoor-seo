import "dotenv/config";

async function startLocalApi() {
  // The npm dev command always serves localhost over HTTP, even if PowerShell inherited production settings.
  process.env.NODE_ENV = "development";
  const { default: app } = await import("./server");
  const port = Number(process.env.PORT || 4000);
  app.listen(port, () => console.log(`API listening on ${port} (development cookies)`));
}

void startLocalApi().catch((error: unknown) => {
  console.error("Could not start local API", error instanceof Error ? error.message : "Unexpected error");
  process.exitCode = 1;
});
