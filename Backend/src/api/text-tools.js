import { Router } from "express";
import { requireUser } from "../middleware/auth.js";
import { aiMlClient } from "../services/ai-ml-client.js";

export const textToolsRouter = Router();

textToolsRouter.post("/check", requireUser, async (req, res) => {
  const { text, include_phrases: includePhrases = true, include_intents: includeIntents = true } = req.body || {};
  if (typeof text !== "string" || text.length < 1 || text.length > 5000) {
    return res.status(422).json({ detail: "text must contain between 1 and 5000 characters" });
  }
  if (typeof includePhrases !== "boolean" || typeof includeIntents !== "boolean") {
    return res.status(422).json({ detail: "include_phrases and include_intents must be booleans" });
  }
  const payload = await aiMlClient.checkText({ text, includePhrases, includeIntents });
  if (payload) {
    payload.provider_status = { ...(payload.provider_status || {}), ai_ml_service: true };
    return res.json(payload);
  }
  return res.json({
    original_text: text,
    language: null,
    issues: [],
    phrases: [],
    intents: [],
    issue_count: 0,
    spelling_issue_count: 0,
    grammar_issue_count: 0,
    provider_status: {
      ai_ml_service: false,
      language_tool: false,
      pyspellchecker: false,
      spacy_model: null
    },
    warnings: ["Text check service is unavailable."]
  });
});

textToolsRouter.post("/references", requireUser, async (req, res, next) => {
  const { text } = req.body || {};
  if (typeof text !== "string" || text.length < 1 || text.length > 5000) {
    return res.status(422).json({ detail: "text must contain between 1 and 5000 characters" });
  }
  try {
    const url = new URL("/api/bible/references", process.env.AI_ML_SERVICE_URL || "http://localhost:8001");
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) return res.status(503).json({ detail: "Bible reference scan service unavailable" });
    const payload = await response.json();
    payload.provider_status = { ...(payload.provider_status || {}), ai_ml_service: true };
    return res.json(payload);
  } catch (error) {
    return next(error);
  }
});
