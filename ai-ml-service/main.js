import "dotenv/config";
import { app } from "./src/app.js";
import { backendPeerMonitor, nlpSidecarMonitor } from "./src/peer-health-monitor.js";
import { closeRuntime, connectRuntime } from "./src/runtime.js";

const port = Number(process.env.PORT || 8001);

async function start() {
  await connectRuntime();
  nlpSidecarMonitor.start();
  while (nlpSidecarMonitor.getState().status !== "connected") {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  const server = app.listen(port, process.env.HOST || "0.0.0.0", () => {
    console.info(`Sanctuary AI/ML API service listening on port ${port}`);
    backendPeerMonitor.start();
  });
  const shutdown = () => {
    backendPeerMonitor.stop();
    nlpSidecarMonitor.stop();
    server.close(async () => {
      await closeRuntime();
      process.exit(0);
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

start().catch((error) => {
  console.error("AI/ML service startup failed:", error);
  process.exitCode = 1;
});
