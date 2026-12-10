import { Router } from "express";
import { getDatabase } from "../core/database.js";
import { requireUser } from "../middleware/auth.js";
import {
  generateRandomToken,
  hashPassword,
  hashToken,
  revokeAllSessions,
  validatePassword,
  verifyPassword
} from "../services/auth-service.js";
import { sendPasswordReset } from "../services/email-service.js";

export const authPasswordRouter = Router();

function validEmail(value) {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

authPasswordRouter.post("/forgot-password", async (req, res, next) => {
  try {
    const email = req.body?.email;
    if (!validEmail(email)) return res.status(422).json({ detail: "A valid email is required" });
    const users = getDatabase().collection("users");
    const user = await users.findOne({ email });
    if (user?.password_hash) {
      const token = generateRandomToken(48);
      const timestamp = new Date();
      await users.updateOne({ _id: user._id }, { $set: {
        password_reset_token_hash: hashToken(token),
        password_reset_expires_at: new Date(timestamp.getTime() + 3600000),
        password_reset_requested_at: timestamp
      } });
      const frontendUrl = process.env.FRONTEND_PASSWORD_RESET_URL || "http://localhost:19006/reset-password";
      const resetLink = `${frontendUrl}?token=${encodeURIComponent(token)}`;
      void sendPasswordReset(email, user.name || "Friend", resetLink).catch((error) =>
        console.error("Password reset email failed:", error)
      );
    }
    return res.json({ message: "If that email is registered, a password reset link has been sent." });
  } catch (error) {
    return next(error);
  }
});

authPasswordRouter.post("/reset-password", async (req, res, next) => {
  try {
    const { token, new_password: newPassword } = req.body || {};
    if (typeof token !== "string" || typeof newPassword !== "string") {
      return res.status(422).json({ detail: "token and new_password are required" });
    }
    const users = getDatabase().collection("users");
    const user = await users.findOne({ password_reset_token_hash: hashToken(token) });
    if (!user || !user.password_reset_expires_at || new Date() > user.password_reset_expires_at) {
      return res.status(400).json({ detail: "Invalid or expired password reset token." });
    }
    try {
      validatePassword(newPassword);
    } catch (error) {
      return res.status(400).json({ detail: error.message });
    }
    const timestamp = new Date();
    await users.updateOne({ _id: user._id }, {
      $set: {
        password_hash: await hashPassword(newPassword),
        updated_at: timestamp,
        last_login_at: timestamp,
        is_locked: false,
        failed_login_attempts: 0,
        locked_until: null
      },
      $unset: {
        password_reset_token_hash: "",
        password_reset_expires_at: "",
        password_reset_requested_at: ""
      }
    });
    await revokeAllSessions(String(user._id));
    return res.json({ message: "Password reset successfully. Please log in with your new password." });
  } catch (error) {
    return next(error);
  }
});

authPasswordRouter.post("/change-password", requireUser, async (req, res, next) => {
  try {
    const { current_password: currentPassword, new_password: newPassword } = req.body || {};
    if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
      return res.status(422).json({ detail: "current_password and new_password are required" });
    }
    const user = req.user;
    if (!user.password_hash) {
      return res.status(400).json({ detail: "Password change is not available for this account (OAuth-only)." });
    }
    if (!(await verifyPassword(currentPassword, user.password_hash))) {
      return res.status(401).json({ detail: "Current password is incorrect." });
    }
    try {
      validatePassword(newPassword);
    } catch (error) {
      return res.status(400).json({ detail: error.message });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ detail: "Please choose a different password than your current one." });
    }
    await getDatabase().collection("users").updateOne({ _id: user._id }, {
      $set: {
        password_hash: await hashPassword(newPassword),
        updated_at: new Date(),
        is_locked: false,
        failed_login_attempts: 0,
        locked_until: null
      },
      $unset: {
        password_reset_token_hash: "",
        password_reset_expires_at: "",
        password_reset_requested_at: ""
      }
    });
    await revokeAllSessions(String(user._id));
    return res.json({ message: "Password changed successfully. Please log in again." });
  } catch (error) {
    return next(error);
  }
});
