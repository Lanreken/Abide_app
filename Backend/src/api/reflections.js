import { ObjectId } from "mongodb";
import { Router } from "express";
import { getDatabase } from "../core/database.js";
import { aiMlClient } from "../services/ai-ml-client.js";

export const reflectionsRouter = Router();

const now = () => new Date();
const validId = (id) => ObjectId.isValid(id) ? new ObjectId(id) : null;
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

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

function responseFor(reflection) {
  return {
    id: String(reflection._id),
    user_id: reflection.user_id,
    title: reflection.title,
    content: reflection.content,
    emotions: reflection.emotions ?? [],
    primary_emotion: reflection.primary_emotion ?? null,
    sentiment_score: reflection.sentiment_score ?? null,
    themes: reflection.themes ?? [],
    bible_verses: normalizeBibleVerses(reflection.bible_verses),
    growth_indicators: reflection.growth_indicators ?? [],
    text_quality: reflection.text_quality ?? null,
    created_at: reflection.created_at,
    updated_at: reflection.updated_at
  };
}

function validateContent(body) {
  if (!isRecord(body)) return "Request body must be an object";
  if (typeof body.title !== "string") return "title is required";
  if (typeof body.content !== "string") return "content is required";
  if (body.emotions !== undefined && (!Array.isArray(body.emotions) || body.emotions.some((emotion) => typeof emotion !== "string"))) {
    return "emotions must be an array of strings";
  }
  if (body.primary_emotion !== undefined && body.primary_emotion !== null && typeof body.primary_emotion !== "string") {
    return "primary_emotion must be a string or null";
  }
  return null;
}

async function refreshAnalysis(collection, reflectionId, userId, content, emotions, fallbackPrimaryEmotion) {
  const [analysis, textQuality] = await Promise.all([
    aiMlClient.analyzeReflection({ userId, reflectionId, text: content, emotions }),
    aiMlClient.checkText({ text: content })
  ]);
  const update = { updated_at: now() };
  if (analysis) {
    update.sentiment_score = analysis.sentiment?.compound ?? analysis.sentiment ?? null;
    update.themes = analysis.themes ?? [];
    update.primary_emotion = analysis.primary_emotion ?? fallbackPrimaryEmotion ?? null;
    update.growth_indicators = analysis.growth_indicators ?? [];
    update.bible_verses = normalizeBibleVerses(analysis.bible_verses);
    update.ai_analysis_complete = true;
  }
  if (textQuality) {
    update.text_quality = {
      ...textQuality,
      provider_status: { ...(textQuality.provider_status || {}), ai_ml_service: true }
    };
  }
  if (Object.keys(update).length > 1) {
    await collection.updateOne({ _id: new ObjectId(reflectionId) }, { $set: update });
  }
}

reflectionsRouter.post("/", async (req, res, next) => {
  const error = validateContent(req.body);
  if (error) return res.status(422).json({ detail: error });
  try {
    const collection = getDatabase().collection("reflections");
    const timestamp = now();
    const reflection = {
      user_id: String(req.user._id),
      title: req.body.title,
      content: req.body.content,
      emotions: req.body.emotions ?? [],
      primary_emotion: req.body.primary_emotion ?? req.body.emotions?.[0] ?? null,
      sentiment_score: null,
      themes: [],
      bible_verses: [],
      growth_indicators: [],
      text_quality: null,
      is_deleted: false,
      deleted_at: null,
      created_at: timestamp,
      updated_at: timestamp
    };
    const { insertedId } = await collection.insertOne(reflection);
    await refreshAnalysis(collection, String(insertedId), reflection.user_id, reflection.content, reflection.emotions, reflection.primary_emotion);
    return res.status(201).json(responseFor(await collection.findOne({ _id: insertedId })));
  } catch (error) {
    return next(error);
  }
});

reflectionsRouter.get("/", async (req, res, next) => {
  try {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.page_size ?? 20);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      return res.status(422).json({ detail: "Invalid pagination values" });
    }
    const query = { user_id: String(req.user._id), is_deleted: false };
    if (req.query.emotion) query.emotions = String(req.query.emotion);
    if (req.query.start_date || req.query.end_date) {
      query.created_at = {};
      if (req.query.start_date) query.created_at.$gte = new Date(String(req.query.start_date));
      if (req.query.end_date) query.created_at.$lte = new Date(String(req.query.end_date));
    }
    const records = await getDatabase().collection("reflections")
      .find(query).sort({ created_at: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray();
    return res.json(records.map(responseFor));
  } catch (error) {
    return next(error);
  }
});

reflectionsRouter.get("/analytics/summary", async (req, res, next) => {
  try {
    const collection = getDatabase().collection("reflections");
    const userId = String(req.user._id);
    const match = { user_id: userId, is_deleted: false };
    const [total, recent, breakdown] = await Promise.all([
      collection.countDocuments(match),
      collection.countDocuments({ ...match, created_at: { $gte: new Date(Date.now() - 7 * 86400000) } }),
      collection.aggregate([
        { $match: match },
        { $unwind: "$emotions" },
        { $group: { _id: "$emotions", count: { $sum: 1 } } }
      ]).toArray()
    ]);
    return res.json({
      total_count: total,
      recent_count: recent,
      emotions_breakdown: breakdown.map(({ _id, count }) => ({ emotion: _id, count }))
    });
  } catch (error) {
    return next(error);
  }
});

reflectionsRouter.get("/:reflection_id", async (req, res, next) => {
  try {
    const id = validId(req.params.reflection_id);
    const record = id && await getDatabase().collection("reflections").findOne({
      _id: id, user_id: String(req.user._id), is_deleted: false
    });
    if (!record) return res.status(404).json({ detail: "Reflection not found" });
    return res.json(responseFor(record));
  } catch (error) {
    return next(error);
  }
});

reflectionsRouter.put("/:reflection_id", async (req, res, next) => {
  try {
    if (!isRecord(req.body)) return res.status(422).json({ detail: "Request body must be an object" });
    const allowed = ["title", "content", "emotions", "primary_emotion"];
    const update = Object.fromEntries(allowed.filter((field) => field in req.body).map((field) => [field, req.body[field]]));
    if (update.title !== undefined && update.title !== null && typeof update.title !== "string") return res.status(422).json({ detail: "title must be a string or null" });
    if (update.content !== undefined && update.content !== null && typeof update.content !== "string") return res.status(422).json({ detail: "content must be a string or null" });
    if (update.emotions !== undefined && (!Array.isArray(update.emotions) || update.emotions.some((emotion) => typeof emotion !== "string"))) return res.status(422).json({ detail: "emotions must be an array of strings" });
    if ("emotions" in update && !("primary_emotion" in update)) update.primary_emotion = update.emotions[0] ?? null;
    const id = validId(req.params.reflection_id);
    if (!id) return res.status(404).json({ detail: "Reflection not found" });
    update.updated_at = now();
    const collection = getDatabase().collection("reflections");
    const result = await collection.updateOne({
      _id: id, user_id: String(req.user._id), is_deleted: false
    }, { $set: update });
    if (!result.matchedCount) return res.status(404).json({ detail: "Reflection not found" });
    let record = await collection.findOne({ _id: id });
    if ("content" in update || "emotions" in update) {
      await refreshAnalysis(collection, String(id), String(req.user._id), record.content, record.emotions ?? [], record.primary_emotion);
      record = await collection.findOne({ _id: id });
    }
    return res.json(responseFor(record));
  } catch (error) {
    return next(error);
  }
});

reflectionsRouter.delete("/:reflection_id", async (req, res, next) => {
  try {
    const id = validId(req.params.reflection_id);
    const result = id && await getDatabase().collection("reflections").updateOne({
      _id: id, user_id: String(req.user._id)
    }, { $set: { is_deleted: true, deleted_at: now() } });
    if (!result?.matchedCount) return res.status(404).json({ detail: "Reflection not found" });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});
