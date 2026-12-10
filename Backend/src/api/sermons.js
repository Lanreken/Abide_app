import { ObjectId } from "mongodb";
import { Router } from "express";
import { getDatabase } from "../core/database.js";
import { aiMlClient } from "../services/ai-ml-client.js";

export const sermonsRouter = Router();

const now = () => new Date();
const optionalStringFields = ["preacher", "church", "season"];
const updateFields = [
  "title", "preacher", "church", "date", "notes",
  "key_points", "bible_references", "themes"
];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function pick(value, fields) {
  return Object.fromEntries(fields.filter((field) => field in value).map((field) => [field, value[field]]));
}

function validateSermon(value, { partial = false } = {}) {
  if (!isRecord(value)) {
    return "Request body must be an object";
  }

  if (!partial && typeof value.title !== "string") {
    return "title is required";
  }
  if (value.title !== undefined && value.title !== null && typeof value.title !== "string") {
    return "title must be a string or null";
  }

  for (const field of [...optionalStringFields, "notes", "idempotency_key"]) {
    if (value[field] !== undefined && value[field] !== null && typeof value[field] !== "string") {
      return `${field} must be a string or null`;
    }
  }

  for (const field of ["key_points", "bible_references", "themes"]) {
    if (value[field] !== undefined &&
        (!Array.isArray(value[field]) || value[field].some((item) => typeof item !== "string"))) {
      return `${field} must be an array of strings`;
    }
  }

  if (value.date !== undefined && value.date !== null &&
      (typeof value.date !== "string" || Number.isNaN(Date.parse(value.date)))) {
    return "date must be a valid date";
  }
  return null;
}

function responseFor(sermon) {
  return {
    id: String(sermon._id),
    user_id: sermon.user_id,
    title: sermon.title,
    preacher: sermon.preacher ?? null,
    church: sermon.church ?? null,
    date: sermon.date ?? null,
    season: sermon.season ?? null,
    notes: sermon.notes ?? "",
    key_points: sermon.key_points ?? [],
    bible_references: sermon.bible_references ?? [],
    themes: sermon.themes ?? [],
    sentiment_score: sermon.sentiment_score ?? null,
    bible_verses: sermon.bible_verses ?? [],
    text_quality: sermon.text_quality ?? null,
    analysis_complete: sermon.analysis_complete ?? false,
    created_at: sermon.created_at,
    updated_at: sermon.updated_at
  };
}

function parseId(id, response) {
  if (!ObjectId.isValid(id)) {
    response.status(404).json({ detail: "Sermon not found" });
    return null;
  }
  return new ObjectId(id);
}

function analysisUpdates(analysis, textQuality, fallbackThemes, initial = false) {
  const values = { updated_at: now() };
  if (initial) values.analysis_complete = false;
  if (analysis) {
    const sentiment = analysis.sentiment;
    values.sentiment_score = isRecord(sentiment) ? sentiment.compound ?? null : sentiment ?? null;
    values.themes = analysis.themes ?? fallbackThemes;
    values.bible_verses = (analysis.bible_verses ?? []).map((verse) =>
      isRecord(verse) ? verse.reference : verse
    );
    values.analysis_complete = true;
  }
  if (textQuality) {
    values.text_quality = {
      ...textQuality,
      provider_status: {
        ...(textQuality.provider_status || {}),
        ai_ml_service: true
      }
    };
  }
  return values;
}

sermonsRouter.post("/", async (req, res, next) => {
  const error = validateSermon(req.body);
  if (error) return res.status(422).json({ detail: error });

  try {
    const db = getDatabase();
    const collection = db.collection("sermons");
    const userId = String(req.user._id);
    const input = {
      title: req.body.title,
      preacher: req.body.preacher ?? null,
      church: req.body.church ?? null,
      date: req.body.date ? new Date(req.body.date) : null,
      season: req.body.season ?? null,
      notes: req.body.notes ?? "",
      key_points: req.body.key_points ?? [],
      bible_references: req.body.bible_references ?? [],
      themes: req.body.themes ?? [],
      idempotency_key: req.body.idempotency_key ?? null
    };

    const existingQuery = { user_id: userId, is_deleted: false };
    if (input.idempotency_key) {
      existingQuery.idempotency_key = input.idempotency_key;
    } else {
      Object.assign(existingQuery, {
        title: input.title,
        date: input.date,
        preacher: input.preacher,
        church: input.church,
        notes: input.notes
      });
    }

    const existing = await collection.findOne(existingQuery);
    if (existing) return res.status(201).json(responseFor(existing));

    const timestamp = now();
    const sermon = {
      ...input,
      user_id: userId,
      theme_signature: input.themes.length ? [...input.themes].sort().join("+") : null,
      sentiment_score: null,
      bible_verses: [],
      analysis_complete: false,
      is_deleted: false,
      deleted_at: null,
      created_at: timestamp,
      updated_at: timestamp
    };
    const { insertedId } = await collection.insertOne(sermon);

    const [analysis, textQuality] = await Promise.all([
      aiMlClient.analyzeSermon({
        userId,
        sermonId: String(insertedId),
        text: sermon.notes,
        title: sermon.title,
        preacher: sermon.preacher,
        church: sermon.church
      }),
      aiMlClient.checkText({ text: sermon.notes })
    ]);

    const updates = analysisUpdates(analysis, textQuality, sermon.themes, true);
    if (Object.keys(updates).length > 2) {
      await collection.updateOne({ _id: insertedId }, { $set: updates });
    }
    const saved = await collection.findOne({ _id: insertedId });
    return res.status(201).json(responseFor(saved));
  } catch (err) {
    return next(err);
  }
});

sermonsRouter.get("/", async (req, res, next) => {
  try {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.page_size ?? 20);
    if (!Number.isInteger(page) || page < 1 ||
        !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      return res.status(422).json({ detail: "Invalid pagination values" });
    }

    const query = { user_id: String(req.user._id), is_deleted: false };
    for (const field of ["preacher", "church"]) {
      if (req.query[field]) query[field] = String(req.query[field]);
    }
    if (req.query.theme) query.themes = String(req.query.theme);
    if (req.query.start_date || req.query.end_date) {
      query.date = {};
      if (req.query.start_date) query.date.$gte = new Date(String(req.query.start_date));
      if (req.query.end_date) query.date.$lte = new Date(String(req.query.end_date));
    }

    const records = await getDatabase().collection("sermons")
      .find(query)
      .sort({ created_at: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .toArray();
    return res.json(records.map(responseFor));
  } catch (err) {
    return next(err);
  }
});

sermonsRouter.get("/:sermon_id", async (req, res, next) => {
  try {
    const id = parseId(req.params.sermon_id, res);
    if (!id) return;
    const sermon = await getDatabase().collection("sermons").findOne({
      _id: id,
      user_id: String(req.user._id),
      is_deleted: false
    });
    if (!sermon) return res.status(404).json({ detail: "Sermon not found" });
    return res.json(responseFor(sermon));
  } catch (err) {
    return next(err);
  }
});

sermonsRouter.put("/:sermon_id", async (req, res, next) => {
  const error = validateSermon(req.body, { partial: true });
  if (error) return res.status(422).json({ detail: error });

  try {
    const id = parseId(req.params.sermon_id, res);
    if (!id) return;

    const update = pick(req.body, updateFields);
    if (update.date) update.date = new Date(update.date);
    if ("themes" in update) {
      update.theme_signature = update.themes.length ? [...update.themes].sort().join("+") : null;
    }
    update.updated_at = now();

    const collection = getDatabase().collection("sermons");
    const result = await collection.updateOne({
      _id: id,
      user_id: String(req.user._id),
      is_deleted: false
    }, { $set: update });
    if (!result.matchedCount) return res.status(404).json({ detail: "Sermon not found" });

    let sermon = await collection.findOne({ _id: id });
    const needsRefresh = ["notes", "title", "preacher", "church", "themes"].some((key) => key in update);
    if (needsRefresh) {
      const [analysis, textQuality] = await Promise.all([
        aiMlClient.analyzeSermon({
          userId: String(req.user._id),
          sermonId: String(id),
          text: sermon.notes ?? "",
          title: sermon.title,
          preacher: sermon.preacher,
          church: sermon.church
        }),
        aiMlClient.checkText({ text: sermon.notes ?? "" })
      ]);
      const updates = analysisUpdates(analysis, textQuality, sermon.themes ?? []);
      await collection.updateOne({ _id: id }, { $set: updates });
      sermon = await collection.findOne({ _id: id });
    }
    return res.json(responseFor(sermon));
  } catch (err) {
    return next(err);
  }
});

sermonsRouter.delete("/:sermon_id", async (req, res, next) => {
  try {
    const id = parseId(req.params.sermon_id, res);
    if (!id) return;
    const result = await getDatabase().collection("sermons").updateOne({
      _id: id,
      user_id: String(req.user._id)
    }, { $set: { is_deleted: true, deleted_at: now() } });
    if (!result.matchedCount) return res.status(404).json({ detail: "Sermon not found" });
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
});
