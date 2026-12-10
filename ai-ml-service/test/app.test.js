import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.BACKEND_SERVICE_URL = "http://127.0.0.1:65535";
process.env.NLP_SERVICE_URL = "http://127.0.0.1:65535";
const { app } = await import("../src/app.js");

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

test("Bible book endpoint returns all 66 canon books with their metadata", async () => {
  const response = await fetch(`${baseUrl}/api/bible/books`);
  const books = await response.json();
  assert.equal(response.status, 200);
  assert.equal(books.length, 66);
  assert.ok(books.every((book) => book.normalized && book.name && book.chapters > 0));
});

test("Bible reference scan normalizes duplicate references", async () => {
  const response = await fetch(`${baseUrl}/api/bible/references`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: "Read John 3:16, then John 3:16 and Psalm 23:1." })
  });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).references, ["John 3:16", "Psalm 23:1"]);
});

test("liveness endpoint stays available independently of dependencies", async () => {
  const response = await fetch(`${baseUrl}/health/live`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "live" });
});

test("readiness reports the NLP sidecar as unavailable before its handshake", async () => {
  const response = await fetch(`${baseUrl}/health/ready`);
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(body.status, "degraded");
  assert.equal(body.nlp, "disconnected");
});

test("readiness reports the backend as unavailable", async () => {
  const response = await fetch(`${baseUrl}/health`);
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(body.status, "degraded");
  assert.equal(body.backend, "disconnected");
});

test("analysis requests fail while the backend handshake is unavailable", async () => {
  const response = await fetch(`${baseUrl}/api/analyze/prayer`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: "A test prayer" })
  });
  assert.equal(response.status, 503);
  assert.match((await response.json()).detail, /Backend handshake is not established/);
});
