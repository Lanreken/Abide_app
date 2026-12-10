import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import { ObjectId } from "mongodb";
import { getDatabase } from "../core/database.js";

export async function requireUser(req, res, next) {
  const authorization = req.get("authorization") || "";
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
  if (!tokenMatch) {
    return res.status(401).set("WWW-Authenticate", "Bearer")
      .json({ detail: "Not authenticated" });
  }

  const secret = process.env.JWT_SECRET_KEY;
  if (!secret) {
    return next(new Error("JWT_SECRET_KEY environment variable is required"));
  }

  let payload;
  try {
    payload = jwt.verify(tokenMatch[1], secret, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).set("WWW-Authenticate", "Bearer")
      .json({ detail: "Invalid or expired access token" });
  }
  if (typeof payload !== "object" || payload.type !== "access" ||
      typeof payload.sub !== "string" || !ObjectId.isValid(payload.sub)) {
    return res.status(401).set("WWW-Authenticate", "Bearer")
      .json({ detail: "Invalid or expired access token" });
  }

  try {
    const db = getDatabase();
    const tokenHash = createHash("sha256").update(tokenMatch[1]).digest("hex");
    const session = await db.collection("sessions").findOne({
      access_token_hash: tokenHash,
      is_active: true,
      revoked: false,
      expires_at: { $gt: new Date() }
    });
    if (!session) {
      return res.status(401).json({ detail: "Session expired or logged out. Please log in again." });
    }

    await db.collection("sessions").updateOne(
      { _id: session._id },
      { $set: { last_used_at: new Date() } }
    );
    const user = await db.collection("users").findOne({ _id: new ObjectId(payload.sub) });
    if (!user) return res.status(404).json({ detail: "User not found" });
    if (user.is_active === false) return res.status(403).json({ detail: "Account deactivated" });

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}
