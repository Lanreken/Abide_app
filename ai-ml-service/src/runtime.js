import { MongoClient } from "mongodb";
import { createClient } from "redis";
import { resolveRedisOptions } from "./redis-config.js";

let client;
let db;
export const redisClient = createClient(resolveRedisOptions({
  url: process.env.REDIS_URL || "redis://localhost:6379",
  tls: process.env.REDIS_TLS,
  username: process.env.REDIS_USERNAME,
  password: process.env.REDIS_PASSWORD
}));

redisClient.on("error", (error) => console.error("AI/ML Redis error:", error));

export async function connectRuntime() {
  client = new MongoClient(process.env.MONGODB_URL || "mongodb://localhost:27017", {
    serverSelectionTimeoutMS: 8000
  });
  await client.connect();
  await client.db("admin").command({ ping: 1 });
  db = client.db(process.env.MONGODB_DB_NAME || "sanctuary");
  await Promise.all([
    db.collection("verse_suggestions_history")
      .createIndex({ theme_signature: 1, user_id: 1, created_at: -1 }),
    db.collection("generated_affirmations")
      .createIndex({ user_id: 1, date: 1 })
  ]);
  await redisClient.connect();
  await redisClient.ping();
}

export function getDatabase() {
  if (!db) throw new Error("AI/ML MongoDB has not been connected");
  return db;
}

export async function closeRuntime() {
  await Promise.all([
    client ? client.close() : Promise.resolve(),
    redisClient.isOpen ? redisClient.quit() : Promise.resolve()
  ]);
}
