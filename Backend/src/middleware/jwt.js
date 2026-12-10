import { SignJWT } from "jose";
import { randomUUID } from "node:crypto";

if (!process.env.JWT_SECRET_KEY) {
  throw new Error("JWT_SECRET_KEY environment variable is required");
}

if (process.env.JWT_SECRET_KEY.length < 32) {
  throw new Error("JWT_SECRET_KEY must be at least 32 characters long");
}

const secretKey = new TextEncoder().encode(process.env.JWT_SECRET_KEY);
const accessExpireMins = Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || 60);
const refreshExpireDays = Number(process.env.REFRESH_TOKEN_EXPIRE_DAYS || 30);

export const generateAccessToken = async ({ userId, role }) => {
  return await new SignJWT({ role, type: "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setIssuer("urn:app:auth")
    .setAudience("urn:app:api")
    .setExpirationTime(`${accessExpireMins}m`)
    .sign(secretKey);
};

export const generateRefreshToken = async ({ userId }) => {
  return await new SignJWT({ type: "refresh" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
     // Unique token ID for database revocation/rotation
    .setJti(randomUUID())
    .setIssuedAt()
    .setIssuer("urn:app:auth")
    .setAudience("urn:app:api")
    .setExpirationTime(`${refreshExpireDays}d`)
    .sign(secretKey);
};
