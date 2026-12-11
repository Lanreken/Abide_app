import assert from "node:assert/strict";
import { test } from "node:test";
import { createPeerHealthMonitor } from "../src/services/peer-health-monitor.js";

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
    peerName: "AI/ML service",
    url: "http://localhost:8001",
    healthPath: "/health/ready",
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

  assert.deepEqual(paths, ["/health/ready", "/health/ready", "/health/ready", "/health/ready"]);
  assert.deepEqual(transitions.map(({ previous, status }) => [previous, status]), [
    ["unknown", "connected"],
    ["connected", "disconnected"],
    ["disconnected", "connected"]
  ]);
  assert.equal(monitor.getState().status, "connected");
});
