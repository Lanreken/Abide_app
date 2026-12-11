const baseUrl = process.env.AI_ML_SERVICE_URL || "http://localhost:8001";

export class AiMlServiceError extends Error {
  constructor(message, status = 503) {
    super(message);
    this.name = "AiMlServiceError";
    this.status = status;
  }
}

async function post(path, body, params, timeoutMs = 30000) {
  const url = new URL(path, baseUrl);
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  }

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    console.error(`AI/ML request failed for ${path}:`, error);
    throw new AiMlServiceError("AI/ML service is unavailable");
  }

  if (!response.ok) {
    console.error(`AI/ML returned ${response.status} for ${path}: ${await response.text()}`);
    const status = response.status >= 500 ? 503 : response.status;
    throw new AiMlServiceError(`AI/ML service returned HTTP ${response.status}`, status);
  }

  try {
    return await response.json();
  } catch (error) {
    console.error(`AI/ML JSON decode failed for ${path}:`, error);
    throw new AiMlServiceError("AI/ML service returned an invalid response", 502);
  }
}

export const aiMlClient = {
  analyzePrayer({ userId, prayerId, text }) {
    return post(
      "/api/analyze/prayer",
      { text },
      { user_id: userId, prayer_id: prayerId }
    );
  },

  analyzeReflection({ userId, reflectionId, text, emotions = [] }) {
    return post(
      "/api/analyze/reflection",
      { text, emotions },
      { user_id: userId, reflection_id: reflectionId }
    );
  },

  analyzeSermon({ userId, sermonId, text, title, preacher, church }) {
    return post(
      "/api/analyze/sermon",
      { text, title, preacher, church },
      { user_id: userId, sermon_id: sermonId }
    );
  },

  checkText({ text, includePhrases = true, includeIntents = true }) {
    return post("/api/analyze/text/check", {
      text,
      include_phrases: includePhrases,
      include_intents: includeIntents
    });
  },

  generateAffirmations({ userId, preference, profile }) {
    return post("/api/analyze/affirmations/generate", {
      user_id: userId,
      preference,
      force_regenerate: false,
      profile
    });
  }
};
