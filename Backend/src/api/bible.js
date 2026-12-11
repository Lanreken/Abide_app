import { Router } from "express";
import { requireUser } from "../middleware/auth.js";

export const bibleRouter = Router();
const baseUrl = process.env.AI_ML_SERVICE_URL || "http://localhost:8001";

async function bibleRequest(method, path, { params, body } = {}) {
  const url = new URL(path, baseUrl);
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  try {
    const response = await fetch(url, {
      method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) {
      console.error(`Bible service returned ${response.status} for ${path}: ${await response.text()}`);
      return null;
    }
    return await response.json();
  } catch (error) {
    console.error(`Bible service request failed for ${path}:`, error);
    return null;
  }
}

bibleRouter.get("/books", requireUser, async (_req, res) => {
  const payload = await bibleRequest("GET", "/api/bible/books");
  if (!payload) return res.status(503).json({ detail: "Bible book list service unavailable" });
  return res.json(payload);
});

bibleRouter.get("/versions", requireUser, async (_req, res) => {
  const payload = await bibleRequest("GET", "/api/bible/versions");
  if (!payload) return res.status(503).json({ detail: "Bible versions service unavailable" });
  return res.json(payload);
});

bibleRouter.post("/references", requireUser, async (req, res) => {
  const { text } = req.body || {};
  if (!text) return res.status(400).json({ detail: "Text is required for Bible reference detection" });
  const payload = await bibleRequest("POST", "/api/bible/references", { body: { text } });
  if (!payload) return res.status(503).json({ detail: "Bible reference detection service unavailable" });
  return res.json(payload);
});

bibleRouter.get("/verse", async (req, res) => {
  const { reference, version = "KJV", versions } = req.query;
  if (typeof reference !== "string" || !reference) return res.status(422).json({ detail: "reference is required" });
  const payload = await bibleRequest("GET", "/api/bible/verse", {
    params: { reference, version, versions }
  });
  if (!payload) return res.status(503).json({ detail: "Bible verse lookup service unavailable" });
  return res.json(payload);
});

bibleRouter.get("/chapter", async (req, res) => {
  const { book, chapter, version = "KJV" } = req.query;
  const parsedChapter = Number(chapter);
  if (typeof book !== "string" || !book || !Number.isInteger(parsedChapter) || parsedChapter < 1) {
    return res.status(422).json({ detail: "book and a positive chapter are required" });
  }
  const payload = await bibleRequest("GET", "/api/bible/chapter", {
    params: { book, chapter: parsedChapter, version }
  });
  if (!payload) return res.status(503).json({ detail: "Bible chapter lookup service unavailable" });
  return res.json(payload);
});
