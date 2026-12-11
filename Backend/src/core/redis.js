import { createClient } from "redis";
import { resolveRedisOptions } from "./redis-config.js";

export const redisClient = createClient(resolveRedisOptions({
  url: process.env.REDIS_URL,
  tls: process.env.REDIS_TLS,
  username: process.env.REDIS_USERNAME,
  password: process.env.REDIS_PASSWORD
}));

redisClient.on("error", (error) => {
  console.error("Redis client error:", error);
});

export async function connectRedis() {
  if (!redisClient.isOpen) {
    await redisClient.connect();
  }
}

export async function closeRedis() {
  if (redisClient.isOpen) {
    await redisClient.quit();
  }
}
 