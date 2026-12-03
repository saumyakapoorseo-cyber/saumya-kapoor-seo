import "dotenv/config";

async function startLocalApi() {
  // Keep the local API in development mode even if the shell inherited production settings.
  process.env.NODE_ENV = "development";
  const { default: app } = await import("./server");
  const port = Number(process.env.PORT || 4000);
  app.listen(port, () => console.log(`API listening on ${port}`));
}

void startLocalApi().catch((error: unknown) => {
  console.error("Could not start local API", error instanceof Error ? error.message : "Unexpected error");
  process.exitCode = 1;
});
