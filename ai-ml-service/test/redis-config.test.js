import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveRedisOptions, resolveRedisUrl } from "../src/redis-config.js";

test("bare Redis endpoints receive a scheme and honor the TLS setting", () => {
  assert.equal(resolveRedisUrl("cache.example:6379"), "redis://cache.example:6379");
  assert.equal(resolveRedisUrl("cache.example:6380", "yes"), "rediss://cache.example:6380");
});

test("invalid Redis protocols fail with a useful configuration message", () => {
  assert.throws(() => resolveRedisOptions({ url: "http://cache.example:6379" }), /Invalid REDIS_URL/);
});
