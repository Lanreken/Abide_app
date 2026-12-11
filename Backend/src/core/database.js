import { MongoClient } from "mongodb";

let client;
let db;

const indexes = [
  ["users", "email", { unique: true }],
  ["users", "google_id", { sparse: true }],
  ["users", "apple_id", { sparse: true }],
  ["sessions", "user_id", {}],
  ["sessions", "access_token_hash", {}],
  ["sessions", "refresh_token_hash", {}],
  ["sessions", "expires_at", { expireAfterSeconds: 0 }],
  ["reflections", { user_id: 1, created_at: -1 }, {}],
  ["reflections", { user_id: 1, is_deleted: 1 }, {}],
  ["reflections", { user_id: 1, emotions: 1 }, {}],
  ["prayers", { user_id: 1, created_at: -1 }, {}],
  ["prayers", { user_id: 1, is_answered: 1 }, {}],
  ["prayers", { user_id: 1, is_deleted: 1 }, {}],
  ["sermons", { user_id: 1, created_at: -1 }, {}],
  ["sermons", { user_id: 1, is_deleted: 1 }, {}],
  ["affirmations", { source: 1, is_deleted: 1 }, {}],
  ["affirmations", { user_id: 1, is_favorite: 1 }, {}]
];

async function connectToMongo(url, dbName) {
  const nextClient = new MongoClient(url, { serverSelectionTimeoutMS: 8000 });
  try {
    await nextClient.connect();
    await nextClient.db("admin").command({ ping: 1 });
    client = nextClient;
    db = client.db(dbName);
  } catch (error) {
    await nextClient.close();
    throw error;
  }
}

export async function connectDatabase() {
  let mongoUrl = process.env.MONGODB_URL || "mongodb://localhost:27017";
  const dbName = process.env.MONGODB_DB_NAME || "sanctuary";
  const shouldFallback = ["1", "true", "yes"].includes(
    (process.env.MONGODB_LOCAL_FALLBACK || "false").toLowerCase()
  );
  const localUrl = process.env.LOCAL_MONGODB_URL || "mongodb://localhost:27017";

  if (mongoUrl.startsWith("mongodb+srv://") && !mongoUrl.includes("@")) {
    const username = process.env.MONGODB_USERNAME;
    const password = process.env.MONGODB_PASSWORD;
    if (username && password) {
      mongoUrl = mongoUrl.replace(
        "mongodb+srv://",
        `mongodb+srv://${encodeURIComponent(username)}:${encodeURIComponent(password)}@`
      );
    } else {
      throw new Error("MongoDB Atlas credentials missing.");
    }
  }

  try {
    await connectToMongo(mongoUrl, dbName);
  } catch (error) {
    if (!shouldFallback || !mongoUrl.startsWith("mongodb+srv://")) {
      throw error;
    }

    console.warn(`MongoDB Atlas connection failed; trying local fallback: ${localUrl}`);
    await connectToMongo(localUrl, dbName);
  }

  for (const [collection, keys, options] of indexes) {
    await db.collection(collection).createIndex(keys, options);
  }
  console.info(`Connected to MongoDB: ${dbName}; indexes created`);
}

export function getDatabase() {
  if (!db) {
    throw new Error("MongoDB has not been connected");
  }
  return db;
}

export async function closeDatabase() {
  if (client) {
    await client.close();
    client = undefined;
    db = undefined;
  }
}
