import assert from "node:assert/strict";
import { test } from "node:test";
import { createPeerHealthMonitor } from "../src/peer-health-monitor.js";

test("peer monitor reports only handshake state transitions", async () => {
  const responses = [
    { ok: true, status: 200 },
    { ok: false, status: 503 },
    { ok: false, status: 503 },
    { ok: true, status: 200 }
  ];
  const transitions = [];
  const paths = [];
  const monitor = createPeerHealthMonitor({
    peerName: "Backend service",
    url: "http://localhost:8000",
    fetchImpl: async (url) => {
      paths.push(url.pathname);
      return responses.shift();
    },
    onTransition: (transition) => transitions.push(transition)
  });

  await monitor.check();
  await monitor.check();
  await monitor.check();
  await monitor.check();

  assert.deepEqual(paths, ["/health/live", "/health/live", "/health/live", "/health/live"]);
  assert.deepEqual(transitions.map(({ previous, status }) => [previous, status]), [
    ["unknown", "connected"],
    ["connected", "disconnected"],
    ["disconnected", "connected"]
  ]);
  assert.equal(monitor.getState().status, "connected");
});

test("NLP sidecar monitor checks its health endpoint", async () => {
  let checkedPath;
  const monitor = createPeerHealthMonitor({
    peerName: "NLP sidecar",
    url: "http://localhost:8002",
    healthPath: "/health",
    fetchImpl: async (url) => {
      checkedPath = url.pathname;
      return { ok: true, status: 200 };
    },
    onTransition: () => {}
  });

  await monitor.check();

  assert.equal(checkedPath, "/health");
  assert.equal(monitor.getState().status, "connected");
});
