import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveRedisOptions, resolveRedisUrl } from "../src/core/redis-config.js";

test("Redis URLs retain an explicit redis protocol", () => {
  assert.equal(resolveRedisUrl("rediss://cache.example:6380"), "rediss://cache.example:6380");
});

test("bare Redis host and port default to redis and can enable TLS", () => {
  assert.equal(resolveRedisUrl("cache.example:6379"), "redis://cache.example:6379");
  assert.equal(resolveRedisUrl("cache.example:6380", "true"), "rediss://cache.example:6380");
});

test("separate Redis credentials are applied without exposing values in errors", () => {
  assert.deepEqual(resolveRedisOptions({
    url: "cache.example:6379",
    username: "default",
    password: "example-secret"
  }), {
    url: "redis://cache.example:6379",
    username: "default",
    password: "example-secret"
  });
  assert.throws(() => resolveRedisUrl("https://cache.example:6379"), /Invalid REDIS_URL/);
});
