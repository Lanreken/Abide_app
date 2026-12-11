import { Router } from "express";
import { getDatabase } from "../core/database.js";
import { requireUser } from "../middleware/auth.js";
import { writeAuditLog } from "../services/audit-service.js";

export const backupRouter = Router();

const userIdFrom = (req) => String(req.user._id);

backupRouter.get("/export", requireUser, async (req, res, next) => {
  try {
    const db = getDatabase();
    const userId = userIdFrom(req);
    const user = req.user;
    const iso = (value) => value instanceof Date ? value.toISOString() : value ?? null;
    const exportData = {
      export_info: {
        user_id: userId,
        email: user.email,
        name: user.name ?? null,
        exported_at: new Date().toISOString(),
        app: "Sanctuary",
        version: "1.0.0"
      },
      profile: {
        name: user.name ?? null,
        email: user.email,
        bio: user.bio ?? null,
        theme: user.theme ?? null,
        preferences: user.preferences ?? {},
        created_at: iso(user.created_at)
      },
      prayers: [],
      reflections: [],
      sermons: [],
      affirmations: []
    };
    const [prayers, reflections, sermons] = await Promise.all([
      db.collection("prayers").find({ user_id: userId, is_deleted: false }).limit(10000).toArray(),
      db.collection("reflections").find({ user_id: userId, is_deleted: false }).limit(10000).toArray(),
      db.collection("sermons").find({ user_id: userId, is_deleted: false }).limit(10000).toArray()
    ]);
    exportData.prayers = prayers.map((item) => ({
      title: item.title, content: item.content, status: item.status,
      themes: item.themes ?? [], urgency: item.urgency,
      is_answered: item.is_answered, answer_note: item.answer_note ?? null,
      answered_at: iso(item.answered_at), bible_verses: item.bible_verses ?? [],
      text_quality: item.text_quality ?? null,
      created_at: iso(item.created_at), updated_at: iso(item.updated_at)
    }));
    exportData.reflections = reflections.map((item) => ({
      title: item.title, content: item.content, emotions: item.emotions ?? [],
      primary_emotion: item.primary_emotion ?? null, themes: item.themes ?? [],
      bible_verses: item.bible_verses ?? [], growth_indicators: item.growth_indicators ?? [],
      text_quality: item.text_quality ?? null, created_at: iso(item.created_at)
    }));
    exportData.sermons = sermons.map((item) => ({
      title: item.title, preacher: item.preacher ?? null, date: iso(item.date),
      notes: item.notes, bible_references: item.bible_references ?? [],
      key_points: item.key_points ?? [], created_at: iso(item.created_at)
    }));
    await writeAuditLog(db, { userId, action: "data_exported", resourceType: "user", resourceId: userId });
    const filename = `sanctuary_backup_${new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14)}.json`;
    res.set("Content-Disposition", `attachment; filename="${filename}"`);
    return res.type("application/json").send(JSON.stringify(exportData, null, 2));
  } catch (error) {
    return next(error);
  }
});

backupRouter.post("/import", requireUser, async (req, res, next) => {
  try {
    const backup = req.body;
    if (!backup || typeof backup !== "object" || !backup.export_info) {
      return res.status(400).json({ detail: "Invalid backup file format" });
    }
    const strategy = req.query.merge_strategy || "skip_duplicates";
    const imported = { prayers: 0, reflections: 0, sermons: 0, skipped: 0 };
    const db = getDatabase();
    const userId = userIdFrom(req);
    const timestamp = new Date();
    const groups = [
      ["prayers", backup.prayers, (item) => ({
        title: item.title, content: item.content, status: item.status || "pending",
        themes: item.themes || [], urgency: item.urgency || "normal",
        is_answered: item.is_answered || false, answer_note: item.answer_note ?? null,
        bible_verses: item.bible_verses || [], text_quality: item.text_quality ?? null,
        answered_at: null, reminder_enabled: false, reminder_time: null,
        sentiment_score: null, is_deleted: false, deleted_at: null
      })],
      ["reflections", backup.reflections, (item) => ({
        title: item.title, content: item.content, emotions: item.emotions || [],
        primary_emotion: item.primary_emotion ?? null, themes: item.themes || [],
        bible_verses: item.bible_verses || [], growth_indicators: item.growth_indicators || [],
        sentiment_score: null, text_quality: item.text_quality ?? null,
        is_deleted: false, deleted_at: null
      })],
      ["sermons", backup.sermons, (item) => ({
        title: item.title, preacher: item.preacher ?? null, church: item.church ?? null,
        date: item.date ? new Date(item.date) : null, season: null, notes: item.notes || "",
        bible_references: item.bible_references || [], key_points: item.key_points || [],
        themes: [], theme_signature: null, sentiment_score: null, bible_verses: [],
        text_quality: null, analysis_complete: false, idempotency_key: null,
        is_deleted: false, deleted_at: null
      })]
    ];
    for (const [collectionName, items, makeDocument] of groups) {
      if (!Array.isArray(items)) continue;
      const collection = db.collection(collectionName);
      for (const item of items) {
        if (!item || typeof item !== "object" || typeof item.title !== "string" || typeof item.content === "undefined" && collectionName !== "sermons") {
          imported.skipped += 1;
          continue;
        }
        if (strategy === "skip_duplicates") {
          const exists = await collection.findOne({
            user_id: userId, title: item.title, is_deleted: false
          });
          if (exists) {
            imported.skipped += 1;
            continue;
          }
        }
        const document = {
          ...makeDocument(item),
          user_id: userId,
          created_at: timestamp,
          updated_at: timestamp
        };
        await collection.insertOne(document);
        imported[collectionName] += 1;
      }
    }
    await writeAuditLog(db, {
      userId, action: "data_imported", resourceType: "user",
      resourceId: userId, details: imported
    });
    return res.json({ message: "Backup imported successfully", imported });
  } catch (error) {
    return next(error);
  }
});

backupRouter.get("/auto-backup-status", requireUser, async (req, res, next) => {
  try {
    const user = await getDatabase().collection("users").findOne({ _id: req.user._id });
    const settings = user?.backup_settings || {};
    return res.json({
      auto_backup_enabled: settings.enabled ?? false,
      cloud_provider: settings.provider ?? null,
      frequency: settings.frequency || "weekly",
      last_backup_at: settings.last_backup_at ?? null,
      next_backup_at: settings.next_backup_at ?? null
    });
  } catch (error) {
    return next(error);
  }
});

backupRouter.put("/auto-backup-settings", requireUser, async (req, res, next) => {
  const { enabled, provider, frequency = "weekly" } = req.query;
  const isEnabled = enabled === "true";
  if (enabled !== "true" && enabled !== "false") return res.status(422).json({ detail: "enabled must be a boolean" });
  if (!["google_drive", "icloud", "both", "none"].includes(provider)) {
    return res.status(400).json({ detail: "Invalid provider. Must be: google_drive, icloud, both, or none" });
  }
  if (!["daily", "weekly", "monthly"].includes(frequency)) {
    return res.status(400).json({ detail: "Invalid frequency. Must be: daily, weekly, or monthly" });
  }
  try {
    await getDatabase().collection("users").updateOne({ _id: req.user._id }, {
      $set: {
        backup_settings: { enabled: isEnabled, provider, frequency, updated_at: new Date() }
      }
    });
    return res.json({
      message: "Auto-backup settings updated",
      enabled: isEnabled, provider, frequency
    });
  } catch (error) {
    return next(error);
  }
});
