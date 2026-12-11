import multer from "multer";
import { Router } from "express";
import { getDatabase } from "../core/database.js";
import { requireUser } from "../middleware/auth.js";
import {
  hashPassword,
  revokeAllSessions,
  validatePassword,
  verifyPassword
} from "../services/auth-service.js";
import { writeAuditLog } from "../services/audit-service.js";
import { deleteProfilePicture, uploadProfilePicture } from "../services/cloudinary-service.js";

export const usersRouter = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, callback) {
    if (["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mimetype)) {
      return callback(null, true);
    }
    const error = new Error("Invalid file type. Allowed: JPEG, PNG, WEBP, GIF");
    error.status = 400;
    return callback(error);
  }
});

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function profileResponse(user, withUpdated = false) {
  const result = {
    id: String(user._id),
    email: user.email,
    name: user.name ?? null,
    profile_picture_url: user.profile_picture_url ?? null,
    bio: user.bio ?? null,
    theme: user.theme ?? "light"
  };
  if (withUpdated) result.updated_at = user.updated_at;
  else {
    result.preferences = user.preferences ?? {};
    result.created_at = user.created_at;
    result.last_login_at = user.last_login_at ?? null;
  }
  return result;
}

usersRouter.get("/me", requireUser, (req, res) => res.json(profileResponse(req.user)));

usersRouter.put("/me", requireUser, async (req, res, next) => {
  try {
    const body = req.body;
    if (!isRecord(body)) return res.status(422).json({ detail: "Request body must be an object" });
    const update = { updated_at: new Date() };
    for (const field of ["name", "bio"]) {
      if (body[field] !== undefined && body[field] !== null) {
        if (typeof body[field] !== "string") return res.status(422).json({ detail: `${field} must be a string` });
        update[field] = body[field];
      }
    }
    if (body.theme !== undefined && body.theme !== null) {
      if (!["light", "dark", "blue"].includes(body.theme)) {
        return res.status(400).json({ detail: "Invalid theme. Must be: light, dark, or blue" });
      }
      update.theme = body.theme;
    }

    const preferences = { ...(req.user.preferences || {}) };
    if (body.preferences !== undefined) {
      if (!isRecord(body.preferences)) return res.status(422).json({ detail: "preferences must be an object" });
      Object.assign(preferences, body.preferences);
    }
    for (const field of ["belief_type", "church_attendance", "spiritual_preference"]) {
      if (body[field] !== undefined && body[field] !== null) {
        if (typeof body[field] !== "string") return res.status(422).json({ detail: `${field} must be a string` });
        preferences[field] = body[field].trim().toLowerCase();
      }
    }
    if (body.current_mood !== undefined && body.current_mood !== null) {
      if (Array.isArray(body.current_mood)) {
        preferences.current_mood = body.current_mood
          .filter((mood) => typeof mood === "string" && mood.trim())
          .map((mood) => mood.trim().toLowerCase());
      } else if (typeof body.current_mood === "string") {
        preferences.current_mood = body.current_mood.trim().toLowerCase();
      } else {
        return res.status(422).json({ detail: "current_mood must be a string or array of strings" });
      }
    }
    for (const field of ["major_need", "issue_description", "goal_description"]) {
      if (body[field] !== undefined && body[field] !== null) {
        if (typeof body[field] !== "string") return res.status(422).json({ detail: `${field} must be a string` });
        preferences[field] = body[field].trim();
      }
    }
    if (body.seasons !== undefined && body.seasons !== null) {
      if (!Array.isArray(body.seasons)) return res.status(400).json({ detail: "Invalid seasons format. Must be a list of season labels." });
      const seasons = body.seasons.filter((season) => typeof season === "string" && season.trim())
        .map((season) => season.trim().toLowerCase());
      if (seasons.length < 3) return res.status(400).json({ detail: "Please select at least three life seasons to personalize your affirmation." });
      preferences.seasons = seasons;
    }
    if (body.affirmation_preference !== undefined && body.affirmation_preference !== null) {
      if (!["both", "spiritual", "general"].includes(body.affirmation_preference)) {
        return res.status(400).json({ detail: "Invalid affirmation preference. Must be: both, spiritual, or general" });
      }
      update.affirmation_preference = body.affirmation_preference;
    }
    update.preferences = preferences;

    const db = getDatabase();
    const users = db.collection("users");
    await users.updateOne({ _id: req.user._id }, { $set: update });
    await writeAuditLog(db, {
      userId: String(req.user._id),
      action: "profile_updated",
      resourceType: "user",
      resourceId: String(req.user._id),
      details: { fields_updated: Object.keys(update) }
    });
    return res.json(profileResponse(await users.findOne({ _id: req.user._id }), true));
  } catch (error) {
    return next(error);
  }
});

usersRouter.put("/me/password", requireUser, async (req, res, next) => {
  try {
    const { current_password: currentPassword, new_password: newPassword } = req.body || {};
    if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
      return res.status(422).json({ detail: "current_password and new_password are required" });
    }
    if (!req.user.password_hash) return res.status(400).json({ detail: "Password change is not available for this account." });
    if (!(await verifyPassword(currentPassword, req.user.password_hash))) {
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
    await getDatabase().collection("users").updateOne({ _id: req.user._id }, {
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
    await revokeAllSessions(String(req.user._id));
    return res.json({ message: "Password changed successfully. Please log in again." });
  } catch (error) {
    return next(error);
  }
});

usersRouter.put("/me/theme", requireUser, async (req, res, next) => {
  const theme = req.query.theme;
  if (!["light", "dark", "blue"].includes(theme)) {
    return res.status(400).json({ detail: "Invalid theme. Must be: light, dark, or blue" });
  }
  try {
    await getDatabase().collection("users").updateOne({ _id: req.user._id }, {
      $set: { theme, updated_at: new Date() }
    });
    return res.json({ theme });
  } catch (error) {
    return next(error);
  }
});

usersRouter.post("/me/profile-picture", requireUser, upload.single("file"), async (req, res, next) => {
  if (!req.file) return res.status(400).json({ detail: "File is required" });
  try {
    const userId = String(req.user._id);
    const imageUrl = await uploadProfilePicture(req.file.buffer, userId);
    const db = getDatabase();
    await db.collection("users").updateOne({ _id: req.user._id }, {
      $set: { profile_picture_url: imageUrl, updated_at: new Date() }
    });
    await writeAuditLog(db, {
      userId,
      action: "profile_picture_updated",
      resourceType: "user",
      resourceId: userId
    });
    return res.json({ profile_picture_url: imageUrl });
  } catch (error) {
    return next(error);
  }
});

usersRouter.delete("/me/profile-picture", requireUser, async (req, res, next) => {
  try {
    const userId = String(req.user._id);
    await deleteProfilePicture(userId);
    await getDatabase().collection("users").updateOne({ _id: req.user._id }, {
      $set: { profile_picture_url: null, updated_at: new Date() }
    });
    return res.json({ message: "Profile picture removed" });
  } catch (error) {
    return next(error);
  }
});

usersRouter.get("/me/stats", requireUser, async (req, res, next) => {
  try {
    const db = getDatabase();
    const userId = String(req.user._id);
    const filter = { user_id: userId, is_deleted: false };
    const [reflections, prayers, answeredPrayers, sermons] = await Promise.all([
      db.collection("reflections").countDocuments(filter),
      db.collection("prayers").countDocuments(filter),
      db.collection("prayers").countDocuments({ ...filter, is_answered: true }),
      db.collection("sermons").countDocuments(filter)
    ]);
    return res.json({
      reflections_count: reflections,
      prayers_count: prayers,
      answered_prayers: answeredPrayers,
      prayer_answer_rate: prayers ? Math.round(answeredPrayers / prayers * 10000) / 100 : 0,
      sermons_count: sermons
    });
  } catch (error) {
    return next(error);
  }
});

usersRouter.get("/me/export", requireUser, async (req, res, next) => {
  try {
    const db = getDatabase();
    const userId = String(req.user._id);
    const exportData = {
      export_date: new Date().toISOString(),
      user: {
        email: req.user.email,
        name: req.user.name ?? null,
        bio: req.user.bio ?? null,
        theme: req.user.theme ?? null,
        preferences: req.user.preferences ?? {},
        created_at: req.user.created_at?.toISOString?.() ?? null
      }
    };
    const [reflections, prayers, sermons] = await Promise.all([
      db.collection("reflections").find({ user_id: userId, is_deleted: false }).limit(1000).toArray(),
      db.collection("prayers").find({ user_id: userId, is_deleted: false }).limit(1000).toArray(),
      db.collection("sermons").find({ user_id: userId, is_deleted: false }).limit(1000).toArray()
    ]);
    exportData.reflections = reflections.map((item) => ({
      title: item.title, content: item.content, emotions: item.emotions ?? [],
      created_at: item.created_at?.toISOString?.() ?? null
    }));
    exportData.prayers = prayers.map((item) => ({
      title: item.title, content: item.content, status: item.status,
      is_answered: item.is_answered, created_at: item.created_at?.toISOString?.() ?? null
    }));
    exportData.sermons = sermons.map((item) => ({
      title: item.title, preacher: item.preacher, notes: item.notes,
      created_at: item.created_at?.toISOString?.() ?? null
    }));
    await writeAuditLog(db, {
      userId, action: "data_exported", resourceType: "user", resourceId: userId
    });
    return res.json(exportData);
  } catch (error) {
    return next(error);
  }
});

usersRouter.delete("/me", requireUser, async (req, res, next) => {
  try {
    const db = getDatabase();
    const userId = String(req.user._id);
    await deleteProfilePicture(userId);
    const timestamp = new Date();
    await db.collection("users").updateOne({ _id: req.user._id }, {
      $set: {
        email: `deleted_${userId}@deleted.com`,
        name: "Deleted User",
        profile_picture_url: null,
        bio: null,
        preferences: {},
        is_active: false,
        deleted_at: timestamp,
        google_id: null,
        apple_id: null
      },
      $unset: { last_login_at: "" }
    });
    for (const collectionName of ["reflections", "prayers", "sermons", "affirmations"]) {
      await db.collection(collectionName).updateMany({ user_id: userId }, {
        $set: { is_deleted: true, deleted_at: timestamp }
      });
    }
    await revokeAllSessions(userId);
    await writeAuditLog(db, {
      userId, action: "account_deleted", resourceType: "user", resourceId: userId
    });
    return res.json({ message: "Account deleted successfully" });
  } catch (error) {
    return next(error);
  }
});

usersRouter.put("/me/affirmation-preference", requireUser, async (req, res, next) => {
  const preference = req.query.preference;
  if (!["both", "spiritual", "general"].includes(preference)) {
    return res.status(400).json({ detail: "Invalid preference. Must be: both, spiritual, or general" });
  }
  try {
    await getDatabase().collection("users").updateOne({ _id: req.user._id }, {
      $set: { affirmation_preference: preference, updated_at: new Date() }
    });
    return res.json({ affirmation_preference: preference });
  } catch (error) {
    return next(error);
  }
});
