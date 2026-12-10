function logTransition({ peerName, previous, status, error }) {
  if (status === "connected") {
    const description = previous === "disconnected" ? "restored" : "established";
    console.info(`${peerName} handshake ${description}`);
    return;
  }

  const description = previous === "connected" ? "lost" : "unavailable";
  console.error(new Error(`${peerName} handshake ${description}: ${error || "no response"}`));
}

export function createPeerHealthMonitor({
  peerName,
  url,
  healthPath = "/health/live",
  intervalMs = 10_000,
  fetchImpl = fetch,
  onTransition = logTransition
}) {
  let state = { status: "unknown", checkedAt: null, error: null };
  let timer;
  let checking = false;

  async function check() {
    if (checking) return state;
    checking = true;
    let status;
    let error = null;
    try {
      const response = await fetchImpl(new URL(healthPath, url), {
        signal: AbortSignal.timeout(2000)
      });
      status = response.ok ? "connected" : "disconnected";
      if (!response.ok) error = `HTTP ${response.status}`;
    } catch (requestError) {
      status = "disconnected";
      error = requestError?.cause?.code || requestError?.name || "Connection failed";
    } finally {
      checking = false;
    }

    const previous = state.status;
    state = { status, checkedAt: new Date().toISOString(), error };
    if (previous !== status) onTransition({ peerName, previous, status, error });
    return state;
  }

  return {
    check,
    start() {
      if (timer) return;
      void check();
      timer = setInterval(() => void check(), intervalMs);
      timer.unref?.();
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = undefined;
    },
    getState() {
      return { ...state };
    }
  };
}

export const backendPeerMonitor = createPeerHealthMonitor({
  peerName: "Backend service",
  url: process.env.BACKEND_SERVICE_URL || "http://localhost:8000"
});

export const nlpSidecarMonitor = createPeerHealthMonitor({
  peerName: "NLP sidecar",
  url: process.env.NLP_SERVICE_URL || "http://localhost:8002",
  healthPath: "/health"
});
