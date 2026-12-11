import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.JWT_SECRET_KEY ||= "backend-test-secret";
process.env.AI_ML_SERVICE_URL = "http://127.0.0.1:65535";
const { app } = await import("../main.js");
const { aiMlClient } = await import("../src/services/ai-ml-client.js");
let server;
let baseUrl;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test("root endpoint reports the API as running", async () => {
  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    message: "Sanctuary API",
    version: "1.0.0",
    status: "running"
  });
});

test("liveness endpoint stays available independently of dependencies", async () => {
  const response = await fetch(`${baseUrl}/health/live`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "live" });
});

test("readiness reports the AI service as unavailable", async () => {
  const response = await fetch(`${baseUrl}/health`);
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(body.status, "degraded");
  assert.equal(body.ai_ml, "disconnected");
});

test("AI-dependent requests fail with service unavailable when AI is down", async () => {
  await assert.rejects(
    aiMlClient.checkText({ text: "test" }),
    (error) => error.status === 503 && /AI\/ML service is unavailable/.test(error.message)
  );
});

test("CSRF endpoint issues a cookie and matching response token", async () => {
  const response = await fetch(`${baseUrl}/api/auth/csrf-token`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(typeof body.csrf_token, "string");
  assert.match(response.headers.get("set-cookie"), /^csrf_token=/);
});
