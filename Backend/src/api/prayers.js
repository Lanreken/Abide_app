import { ObjectId } from "mongodb";
import { Router } from "express";
import { getDatabase } from "../core/database.js";
import { aiMlClient } from "../services/ai-ml-client.js";

export const prayersRouter = Router();

const now = () => new Date();
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validId(id) {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

function normalizeBibleVerses(values = []) {
  const normalized = [];
  for (const verse of values) {
    if (typeof verse === "string") normalized.push(verse);
    else if (isRecord(verse)) {
      const reference = verse.reference || verse.verse_reference ||
        Object.values(verse).find((value) => typeof value === "string");
      if (typeof reference === "string") normalized.push(reference);
    }
  }
  return normalized;
}

function responseFor(prayer) {
  return {
    id: String(prayer._id),
    user_id: prayer.user_id,
    title: prayer.title,
    content: prayer.content,
    status: prayer.status ?? "pending",
    answered_at: prayer.answered_at ?? null,
    themes: prayer.themes ?? [],
    urgency: prayer.urgency ?? "normal",
    is_answered: prayer.is_answered ?? false,
    answer_note: prayer.answer_note ?? null,
    reminder_enabled: prayer.reminder_enabled ?? false,
    reminder_time: prayer.reminder_time ?? null,
    sentiment_score: prayer.sentiment_score ?? null,
    bible_verses: normalizeBibleVerses(prayer.bible_verses),
    text_quality: prayer.text_quality ?? null,
    created_at: prayer.created_at,
    updated_at: prayer.updated_at
  };
}

function validateCreate(body) {
  if (!isRecord(body)) return "Request body must be an object";
  if (typeof body.title !== "string") return "title is required";
  if (typeof body.content !== "string") return "content is required";
  if (body.themes !== undefined && (!Array.isArray(body.themes) || body.themes.some((item) => typeof item !== "string"))) {
    return "themes must be an array of strings";
  }
  if (body.urgency !== undefined && typeof body.urgency !== "string") return "urgency must be a string";
  if (body.reminder_enabled !== undefined && typeof body.reminder_enabled !== "boolean") {
    return "reminder_enabled must be a boolean";
  }
  if (body.reminder_time != null && Number.isNaN(Date.parse(body.reminder_time))) {
    return "reminder_time must be a valid date";
  }
  return null;
}

async function refreshAnalysis(collection, prayerId, userId, content, urgency) {
  const [analysis, textQuality] = await Promise.all([
    aiMlClient.analyzePrayer({ userId, prayerId, text: content }),
    aiMlClient.checkText({ text: content })
  ]);
  const update = { updated_at: now() };
  if (analysis) {
    update.sentiment_score = analysis.sentiment?.compound ?? analysis.sentiment ?? null;
    update.themes = analysis.themes ?? [];
    update.urgency = analysis.urgency ?? urgency;
    update.bible_verses = normalizeBibleVerses(analysis.bible_verses);
    update.ai_emotions = analysis.emotions ?? [];
    update.ai_analysis_complete = true;
  }
  if (textQuality) {
    update.text_quality = {
      ...textQuality,
      provider_status: { ...(textQuality.provider_status || {}), ai_ml_service: true }
    };
  }
  if (Object.keys(update).length > 1) {
    await collection.updateOne({ _id: new ObjectId(prayerId) }, { $set: update });
  }
}

prayersRouter.post("/", async (req, res, next) => {
  const error = validateCreate(req.body);
  if (error) return res.status(422).json({ detail: error });
  try {
    const collection = getDatabase().collection("prayers");
    const timestamp = now();
    const prayer = {
      user_id: String(req.user._id),
      title: req.body.title,
      content: req.body.content,
      status: "pending",
      answered_at: null,
      themes: req.body.themes ?? [],
      urgency: req.body.urgency ?? "normal",
      is_answered: false,
      answer_note: null,
      reminder_enabled: req.body.reminder_enabled ?? false,
      reminder_time: req.body.reminder_time ? new Date(req.body.reminder_time) : null,
      sentiment_score: null,
      bible_verses: [],
      text_quality: null,
      is_deleted: false,
      deleted_at: null,
      created_at: timestamp,
      updated_at: timestamp
    };
    const { insertedId } = await collection.insertOne(prayer);
    await refreshAnalysis(collection, String(insertedId), prayer.user_id, prayer.content, prayer.urgency);
    return res.status(201).json(responseFor(await collection.findOne({ _id: insertedId })));
  } catch (error) {
    return next(error);
  }
});

prayersRouter.get("/", async (req, res, next) => {
  try {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.page_size ?? 20);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      return res.status(422).json({ detail: "Invalid pagination values" });
    }
    const query = { user_id: String(req.user._id), is_deleted: false };
    if (req.query.status) query.status = String(req.query.status);
    if (req.query.theme) query.themes = String(req.query.theme);
    if (req.query.urgency) query.urgency = String(req.query.urgency);
    if (req.query.is_answered !== undefined) {
      if (req.query.is_answered !== "true" && req.query.is_answered !== "false") {
        return res.status(422).json({ detail: "is_answered must be a boolean" });
      }
      query.is_answered = req.query.is_answered === "true";
    }
    const records = await getDatabase().collection("prayers")
      .find(query).sort({ created_at: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray();
    return res.json(records.map(responseFor));
  } catch (error) {
    return next(error);
  }
});

prayersRouter.get("/analytics/summary", async (req, res, next) => {
  try {
    const collection = getDatabase().collection("prayers");
    const userId = String(req.user._id);
    const base = { user_id: userId, is_deleted: false };
    const [total, answered, pending, breakdown] = await Promise.all([
      collection.countDocuments(base),
      collection.countDocuments({ ...base, is_answered: true }),
      collection.countDocuments({ ...base, is_answered: false }),
      collection.aggregate([
        { $match: base },
        { $unwind: "$themes" },
        { $group: { _id: "$themes", count: { $sum: 1 } } }
      ]).toArray()
    ]);
    return res.json({
      total_count: total,
      answered_count: answered,
      pending_count: pending,
      answer_rate: total ? Math.round((answered / total * 100) * 100) / 100 : 0,
      avg_duration_days: 0,
      themes_breakdown: breakdown.map(({ _id, count }) => ({ theme: _id, count }))
    });
  } catch (error) {
    return next(error);
  }
});

prayersRouter.get("/:prayer_id", async (req, res, next) => {
  try {
    const id = validId(req.params.prayer_id);
    const record = id && await getDatabase().collection("prayers").findOne({
      _id: id, user_id: String(req.user._id), is_deleted: false
    });
    if (!record) return res.status(404).json({ detail: "Prayer not found" });
    return res.json(responseFor(record));
  } catch (error) {
    return next(error);
  }
});

prayersRouter.put("/:prayer_id", async (req, res, next) => {
  try {
    if (!isRecord(req.body)) return res.status(422).json({ detail: "Request body must be an object" });
    const allowed = ["title", "content", "status", "themes", "urgency", "is_answered", "answer_note", "reminder_enabled", "reminder_time"];
    const update = Object.fromEntries(allowed.filter((field) => field in req.body).map((field) => [field, req.body[field]]));
    for (const field of ["title", "content", "status", "urgency", "answer_note"]) {
      if (update[field] !== undefined && update[field] !== null && typeof update[field] !== "string") {
        return res.status(422).json({ detail: `${field} must be a string or null` });
      }
    }
    if (update.themes !== undefined && (!Array.isArray(update.themes) || update.themes.some((item) => typeof item !== "string"))) {
      return res.status(422).json({ detail: "themes must be an array of strings" });
    }
    const id = validId(req.params.prayer_id);
    if (!id) return res.status(404).json({ detail: "Prayer not found" });
    update.updated_at = now();
    if (update.is_answered === true) {
      update.status = "answered";
      update.answered_at = now();
      update.answered_date = now();
    }
    const collection = getDatabase().collection("prayers");
    const result = await collection.updateOne({
      _id: id, user_id: String(req.user._id), is_deleted: false
    }, { $set: update });
    if (!result.matchedCount) return res.status(404).json({ detail: "Prayer not found" });
    let record = await collection.findOne({ _id: id });
    if (typeof update.content === "string") {
      await refreshAnalysis(collection, String(id), String(req.user._id), record.content, record.urgency ?? "normal");
      record = await collection.findOne({ _id: id });
    }
    return res.json(responseFor(record));
  } catch (error) {
    return next(error);
  }
});

prayersRouter.delete("/:prayer_id", async (req, res, next) => {
  try {
    const id = validId(req.params.prayer_id);
    const result = id && await getDatabase().collection("prayers").updateOne({
      _id: id, user_id: String(req.user._id)
    }, { $set: { is_deleted: true, deleted_at: now() } });
    if (!result?.matchedCount) return res.status(404).json({ detail: "Prayer not found" });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

prayersRouter.post("/:prayer_id/mark-answered", async (req, res, next) => {
  try {
    const id = validId(req.params.prayer_id);
    if (!id) return res.status(404).json({ detail: "Prayer not found" });
    const update = {
      is_answered: true,
      status: "answered",
      answered_at: now(),
      answered_date: now(),
      updated_at: now()
    };
    if (typeof req.query.answer_note === "string" && req.query.answer_note) {
      update.answer_note = req.query.answer_note;
    }
    const collection = getDatabase().collection("prayers");
    const result = await collection.updateOne({
      _id: id, user_id: String(req.user._id), is_deleted: false
    }, { $set: update });
    if (!result.matchedCount) return res.status(404).json({ detail: "Prayer not found" });
    return res.json(responseFor(await collection.findOne({ _id: id })));
  } catch (error) {
    return next(error);
  }
});
