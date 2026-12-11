import { createRemoteJWKSet, jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { Router } from "express";
import { getDatabase } from "../core/database.js";
import {
  createSession,
  createTokenPair,
  isAccountLocked,
  recordFailedAttempt,
  resetFailedAttempts,
  revokeAllSessions,
  revokeSession,
  rotateRefreshToken,
  verifySession,
  verifyJwt,
  verifyPassword,
  hashPassword,
  validatePassword
} from "../services/auth-service.js";
import { sendWelcomeEmail } from "../services/email-service.js";

export const authRouter = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const appleKeys = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));

function validEmail(value) {
  return typeof value === "string" && value.length <= 254 && emailPattern.test(value);
}

function encodeState(value) {
  return Buffer.from(value).toString("base64url");
}

function issueTokens(userId, email, req) {
  const tokens = createTokenPair(userId, email);
  return createSession(userId, tokens, req).then(() => tokens);
}

async function getAppleUser(idToken) {
  try {
    const { payload } = await jwtVerify(idToken, appleKeys, {
      issuer: "https://appleid.apple.com",
      audience: process.env.APPLE_CLIENT_ID
    });
    return payload;
  } catch (error) {
    console.error("Apple ID token verification failed:", error);
    return null;
  }
}

authRouter.get("/google/login", (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return res.status(503).json({ detail: "Google OAuth is not configured" });
  const redirectUri = String(req.query.redirect_uri || "sanctuary://oauth");
  const oauthRedirect = process.env.GOOGLE_REDIRECT_URI || "http://localhost:8000/api/auth/google/callback";
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: oauthRedirect,
    response_type: "code",
    scope: "openid email profile",
    access_type: "offline",
    prompt: "consent",
    state: encodeState(redirectUri)
  }).toString();
  return res.json({ auth_url: url.toString() });
});

authRouter.get("/google/callback", (req, res) => {
  if (req.query.error) return res.status(400).json({ detail: `Google OAuth error: ${req.query.error}` });
  if (typeof req.query.code !== "string") return res.status(400).json({ detail: "Missing code from Google callback" });
  let redirectUri = "sanctuary://oauth";
  if (typeof req.query.state === "string") {
    try {
      redirectUri = Buffer.from(req.query.state, "base64url").toString("utf8");
    } catch {
      redirectUri = "sanctuary://oauth";
    }
  }
  let target;
  try {
    target = new URL(redirectUri);
  } catch {
    target = new URL("sanctuary://oauth");
  }
  target.searchParams.set("code", req.query.code);
  return res.redirect(target.toString());
});

authRouter.post("/oauth/google", async (req, res, next) => {
  try {
    if (typeof req.body?.code !== "string") return res.status(422).json({ detail: "code is required" });
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) return res.status(503).json({ detail: "Google OAuth is not configured" });
    const redirectUri = req.body.redirect_uri || process.env.GOOGLE_REDIRECT_URI ||
      "http://localhost:8000/api/auth/google/callback";
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: req.body.code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code"
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!tokenResponse.ok) return res.status(400).json({ detail: "Failed to exchange code with Google" });
    const tokens = await tokenResponse.json();
    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { authorization: `Bearer ${tokens.access_token}` },
      signal: AbortSignal.timeout(15000)
    });
    if (!profileResponse.ok) return res.status(400).json({ detail: "Failed to get user info from Google" });
    const profile = await profileResponse.json();
    if (!profile.id || !validEmail(profile.email)) return res.status(400).json({ detail: "Invalid user info from Google" });

    const users = getDatabase().collection("users");
    let user = await users.findOne({ google_id: profile.id });
    let userId;
    if (!user) {
      const timestamp = new Date();
      const result = await users.insertOne({
        email: profile.email,
        name: profile.name || null,
        google_id: profile.id,
        apple_id: null,
        password_hash: null,
        profile_picture_url: profile.picture || null,
        theme: "light",
        preferences: {},
        email_verified: true,
        is_active: true,
        created_at: timestamp,
        updated_at: timestamp,
        last_login_at: timestamp
      });
      userId = String(result.insertedId);
      void sendWelcomeEmail(profile.email, profile.name || "").catch((error) =>
        console.error("Welcome email failed:", error)
      );
    } else {
      userId = String(user._id);
      if (await isAccountLocked(userId)) return res.status(423).json({ detail: "Account temporarily locked. Try again later." });
      await users.updateOne({ _id: user._id }, { $set: { last_login_at: new Date() } });
      await resetFailedAttempts(userId);
    }
    return res.json({
      ...(await issueTokens(userId, profile.email, req)),
      user: {
        id: userId,
        email: profile.email,
        name: profile.name || null,
        profile_picture_url: profile.picture || null
      }
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.get("/apple/login", (req, res) => {
  const clientId = process.env.APPLE_CLIENT_ID;
  if (!clientId) return res.status(503).json({ detail: "Apple Sign In is not configured" });
  const url = new URL("https://appleid.apple.com/auth/authorize");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: String(req.query.redirect_uri || process.env.APPLE_REDIRECT_URI || "http://localhost:8000/api/auth/apple/callback"),
    response_type: "code",
    scope: "name email",
    response_mode: "query"
  }).toString();
  return res.json({ auth_url: url.toString() });
});

authRouter.post("/oauth/apple", async (req, res, next) => {
  try {
    if (typeof req.body?.code !== "string") return res.status(422).json({ detail: "code is required" });
    const clientId = process.env.APPLE_CLIENT_ID;
    const clientSecret = process.env.APPLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) return res.status(503).json({ detail: "Apple Sign In is not configured" });
    const redirectUri = req.body.redirect_uri || process.env.APPLE_REDIRECT_URI ||
      "http://localhost:8000/api/auth/apple/callback";
    const response = await fetch("https://appleid.apple.com/auth/token", {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`
      },
      body: new URLSearchParams({
        code: req.body.code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code"
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) return res.status(400).json({ detail: "Failed to exchange code with Apple" });
    const tokens = await response.json();
    if (!tokens.id_token) return res.status(400).json({ detail: "No ID token returned by Apple" });
    const profile = await getAppleUser(tokens.id_token);
    if (!profile?.sub || !validEmail(profile.email)) return res.status(400).json({ detail: "Failed to verify Apple ID token" });

    const users = getDatabase().collection("users");
    let user = await users.findOne({ apple_id: profile.sub });
    let userId;
    if (!user) {
      const timestamp = new Date();
      const result = await users.insertOne({
        email: profile.email,
        name: null,
        google_id: null,
        apple_id: profile.sub,
        password_hash: null,
        profile_picture_url: null,
        theme: "light",
        preferences: {},
        email_verified: true,
        is_active: true,
        created_at: timestamp,
        updated_at: timestamp,
        last_login_at: timestamp
      });
      userId = String(result.insertedId);
    } else {
      userId = String(user._id);
      if (await isAccountLocked(userId)) return res.status(423).json({ detail: "Account temporarily locked." });
      await users.updateOne({ _id: user._id }, { $set: { last_login_at: new Date() } });
      await resetFailedAttempts(userId);
    }
    return res.json({
      ...(await issueTokens(userId, profile.email, req)),
      user: { id: userId, email: profile.email, name: typeof profile.name === "string" ? profile.name : null }
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.post("/register", async (req, res, next) => {
  try {
    const { email, password, name } = req.body || {};
    if (!validEmail(email) || typeof password !== "string" ||
        (name !== undefined && name !== null && typeof name !== "string")) {
      return res.status(422).json({ detail: "Invalid registration data" });
    }
    try {
      validatePassword(password);
    } catch (error) {
      return res.status(400).json({ detail: error.message });
    }
    const users = getDatabase().collection("users");
    if (await users.findOne({ email })) return res.status(400).json({ detail: "Email is already registered" });

    const timestamp = new Date();
    const passwordHash = await hashPassword(password);
    const result = await users.insertOne({
      email, name: name ?? null, google_id: null, apple_id: null,
      password_hash: passwordHash, profile_picture_url: null, bio: null,
      theme: "light", preferences: {}, email_verified: false, is_active: true,
      failed_login_attempts: 0, is_locked: false, created_at: timestamp,
      updated_at: timestamp, last_login_at: timestamp
    });
    const userId = String(result.insertedId);
    const tokens = await issueTokens(userId, email, req);
    return res.status(201).json({
      ...tokens,
      user: { id: userId, email, name: name ?? null, created_at: timestamp, last_login_at: timestamp }
    });
  } catch (error) {
    if (error?.code === 11000) return res.status(400).json({ detail: "Email is already registered" });
    return next(error);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!validEmail(email) || typeof password !== "string") return res.status(422).json({ detail: "Invalid email or password" });
    const users = getDatabase().collection("users");
    const user = await users.findOne({ email });
    if (!user) return res.status(401).json({ detail: "Invalid email or password" });
    const userId = String(user._id);
    if (await isAccountLocked(userId)) return res.status(423).json({ detail: "Account temporarily locked. Try again later." });
    if (!user.password_hash || !(await verifyPassword(password, user.password_hash))) {
      await recordFailedAttempt(userId);
      return res.status(401).json({ detail: "Invalid email or password" });
    }
    const timestamp = new Date();
    await users.updateOne({ _id: user._id }, { $set: { last_login_at: timestamp, is_locked: false } });
    await resetFailedAttempts(userId);
    return res.json({
      ...(await issueTokens(userId, email, req)),
      user: {
        id: userId, email: user.email, name: user.name ?? null,
        profile_picture_url: user.profile_picture_url ?? null,
        created_at: user.created_at, last_login_at: timestamp
      }
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.post("/refresh", async (req, res, next) => {
  try {
    const token = req.body?.refresh_token;
    const payload = typeof token === "string" ? verifyJwt(token) : null;
    if (!payload || payload.type !== "refresh" || typeof payload.sub !== "string" || !ObjectId.isValid(payload.sub)) {
      return res.status(401).json({ detail: "Invalid or expired refresh token" });
    }
    if (!(await verifySession(token, "refresh"))) return res.status(401).json({ detail: "Session expired. Please log in again." });
    const user = await getDatabase().collection("users").findOne({ _id: new ObjectId(payload.sub) });
    if (!user || user.is_active === false) return res.status(404).json({ detail: "User not found or inactive" });
    const tokens = createTokenPair(String(user._id), user.email);
    await rotateRefreshToken(token, tokens, String(user._id), req);
    return res.json(tokens);
  } catch (error) {
    return next(error);
  }
});

authRouter.get("/me", requireUserForAuth, (req, res) => {
  const user = req.user;
  return res.json({
    id: String(user._id),
    email: user.email,
    name: user.name ?? null,
    profile_picture_url: user.profile_picture_url ?? null,
    theme: user.theme ?? "light",
    created_at: user.created_at
  });
});

authRouter.post("/logout", requireUserForAuth, async (req, res, next) => {
  try {
    await revokeSession(req.authToken);
    return res.json({ message: "Logged out successfully" });
  } catch (error) {
    return next(error);
  }
});

authRouter.post("/logout/all", requireUserForAuth, async (req, res, next) => {
  try {
    await revokeAllSessions(String(req.user._id));
    return res.json({ message: "Logged out from all devices" });
  } catch (error) {
    return next(error);
  }
});

async function requireUserForAuth(req, res, next) {
  const authorization = req.get("authorization") || "";
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) return res.status(401).set("WWW-Authenticate", "Bearer").json({ detail: "Not authenticated" });
  const payload = verifyJwt(tokenMatch[1]);
  if (!payload || payload.type !== "access" || !ObjectId.isValid(payload.sub)) {
    return res.status(401).set("WWW-Authenticate", "Bearer").json({ detail: "Invalid or expired access token" });
  }
  try {
    const db = getDatabase();
    if (!(await verifySession(tokenMatch[1], "access"))) {
      return res.status(401).json({ detail: "Session expired or logged out. Please log in again." });
    }
    const user = await db.collection("users").findOne({ _id: new ObjectId(payload.sub) });
    if (!user) return res.status(404).json({ detail: "User not found" });
    if (user.is_active === false) return res.status(403).json({ detail: "Account deactivated" });
    req.authToken = tokenMatch[1];
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}
