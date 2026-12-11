import { createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { ObjectId } from "mongodb";
import { getDatabase } from "../core/database.js";

const accessMinutes = Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || 60);
const refreshDays = Number(process.env.REFRESH_TOKEN_EXPIRE_DAYS || 30);
const sessionHash = (token) => createHash("sha256").update(token).digest("hex");

export function createTokenPair(userId, email) {
  const secret = process.env.JWT_SECRET_KEY;
  if (!secret) throw new Error("JWT_SECRET_KEY environment variable is required");
  return {
    access_token: jwt.sign({
      sub: userId,
      email,
      type: "access",
      jti: randomBytes(16).toString("base64url")
    }, secret, { algorithm: "HS256", expiresIn: `${accessMinutes}m` }),
    refresh_token: jwt.sign({
      sub: userId,
      type: "refresh",
      jti: randomBytes(16).toString("base64url")
    }, secret, { algorithm: "HS256", expiresIn: `${refreshDays}d` }),
    token_type: "bearer"
  };
}

export async function createSession(userId, tokens, req) {
  const db = getDatabase();
  const timestamp = new Date();
  await db.collection("sessions").insertOne({
    user_id: userId,
    access_token_hash: sessionHash(tokens.access_token),
    refresh_token_hash: sessionHash(tokens.refresh_token),
    ip_address: req.ip || req.socket.remoteAddress || null,
    user_agent: req.get("user-agent") || null,
    created_at: timestamp,
    expires_at: new Date(timestamp.getTime() + refreshDays * 86400000),
    last_used_at: timestamp,
    is_active: true,
    revoked: false,
    revoked_at: null
  });
}

export async function verifySession(token, tokenType) {
  const field = tokenType === "refresh" ? "refresh_token_hash" : "access_token_hash";
  const db = getDatabase();
  const session = await db.collection("sessions").findOne({
    [field]: sessionHash(token),
    is_active: true,
    revoked: false,
    expires_at: { $gt: new Date() }
  });
  if (!session) return false;
  await db.collection("sessions").updateOne(
    { _id: session._id },
    { $set: { last_used_at: new Date() } }
  );
  return true;
}

export async function revokeSession(token) {
  await getDatabase().collection("sessions").updateOne(
    { access_token_hash: sessionHash(token) },
    { $set: { is_active: false, revoked: true, revoked_at: new Date() } }
  );
}

export async function revokeAllSessions(userId) {
  await getDatabase().collection("sessions").updateMany(
    { user_id: userId },
    { $set: { is_active: false, revoked: true, revoked_at: new Date() } }
  );
}

export async function rotateRefreshToken(oldToken, newTokens, userId, req) {
  await getDatabase().collection("sessions").updateOne(
    { refresh_token_hash: sessionHash(oldToken) },
    { $set: { is_active: false, revoked: true, revoked_at: new Date() } }
  );
  await createSession(userId, newTokens, req);
}

export async function recordFailedAttempt(userId) {
  const users = getDatabase().collection("users");
  const user = await users.findOne({ _id: new ObjectId(userId) });
  if (!user) return;
  const attempts = (user.failed_login_attempts || 0) + 1;
  const update = {
    failed_login_attempts: attempts,
    last_failed_attempt: new Date()
  };
  if (attempts >= 5) {
    update.is_locked = true;
    update.locked_until = new Date(Date.now() + 3600000);
  }
  await users.updateOne({ _id: user._id }, { $set: update });
}

export async function isAccountLocked(userId) {
  const users = getDatabase().collection("users");
  const user = await users.findOne({ _id: new ObjectId(userId) });
  if (!user?.is_locked) return false;
  if (user.locked_until && new Date() > user.locked_until) {
    await resetFailedAttempts(userId);
    return false;
  }
  return true;
}

export async function resetFailedAttempts(userId) {
  await getDatabase().collection("users").updateOne(
    { _id: new ObjectId(userId) },
    { $set: {
      failed_login_attempts: 0,
      last_failed_attempt: null,
      is_locked: false,
      locked_until: null
    } }
  );
}

export function validatePassword(password) {
  if (typeof password !== "string" || password.length < 12) {
    throw new Error("Password must be at least 12 characters long.");
  }
  if (password.includes(" ")) throw new Error("Password cannot contain spaces.");
  if (!/[a-z]/.test(password)) throw new Error("Password must include at least one lowercase letter.");
  if (!/[A-Z]/.test(password)) throw new Error("Password must include at least one uppercase letter.");
  if (!/\d/.test(password)) throw new Error("Password must include at least one number.");
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
    throw new Error("Password must include at least one special character.");
  }
}

export const hashPassword = (password) => bcrypt.hash(password, 12);
export const verifyPassword = (password, passwordHash) => bcrypt.compare(password, passwordHash);
export const hashToken = (token) => sessionHash(token);
export const generateRandomToken = (bytes = 48) => randomBytes(bytes).toString("base64url");

export function verifyJwt(token) {
  try {
    return jwt.verify(token, process.env.JWT_SECRET_KEY, { algorithms: ["HS256"] });
  } catch {
    return null;
  }
}
