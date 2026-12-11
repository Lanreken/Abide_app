import { randomBytes, timingSafeEqual } from "node:crypto";

const protectedMethods = new Set(["POST", "PUT", "DELETE", "PATCH"]);
const exemptPaths = new Set([
  "/api/auth/google/callback",
  "/api/auth/oauth/google",
  "/api/auth/apple/callback",
  "/api/auth/oauth/apple",
  "/api/auth/register",
  "/api/auth/login",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/health",
  "/docs",
  "/openapi.json"
]);

export function generateCsrfToken() {
  return randomBytes(32).toString("base64url");
}

export function csrfProtection(req, res, next) {
  if (!protectedMethods.has(req.method) || exemptPaths.has(req.path)) return next();
  if ((req.get("authorization") || "").startsWith("Bearer ")) return next();

  const cookieToken = req.cookies?.csrf_token;
  const headerToken = req.get("X-CSRF-Token");
  if (!cookieToken || !headerToken) {
    return res.status(403).json({ detail: "CSRF token missing" });
  }

  const cookieBuffer = Buffer.from(cookieToken);
  const headerBuffer = Buffer.from(headerToken);
  if (cookieBuffer.length !== headerBuffer.length ||
      !timingSafeEqual(cookieBuffer, headerBuffer)) {
    return res.status(403).json({ detail: "CSRF token invalid" });
  }
  return next();
}
