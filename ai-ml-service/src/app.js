import { createHash } from "node:crypto";
import express from "express";
import { getDatabase, redisClient } from "./runtime.js";
import { backendPeerMonitor, nlpSidecarMonitor } from "./peer-health-monitor.js";
import { generateDailyAffirmations } from "./services/affirmation-generator.js";
import { selectVerses } from "./services/verse-selector.js";

export const app = express();
app.use(express.json({ limit: "100kb" }));

const nlpUrl = process.env.NLP_SERVICE_URL || "http://localhost:8002";
const confidenceThreshold = Number(process.env.LLM_CONFIDENCE_THRESHOLD || 0.6);
const bibleVersions = {
  KJV: { code: "en-kjv", name: "King James Version", language: "English" },
  NIV: { code: "en-niv", name: "New International Version", language: "English" },
  ESV: { code: "en-esv", name: "English Standard Version", language: "English" },
  NLT: { code: "en-nlt", name: "New Living Translation", language: "English" },
  MSG: { code: "en-msg", name: "The Message", language: "English" },
  NKJV: { code: "en-nkjv", name: "New King James Version", language: "English" },
  ASV: { code: "en-asv", name: "American Standard Version", language: "English" },
  WEB: { code: "en-web", name: "World English Bible", language: "English" },
  AMP: { code: "en-amp", name: "Amplified Bible", language: "English" },
  CSB: { code: "en-csb", name: "Christian Standard Bible", language: "English" },
  RVR60: { code: "es-rvr", name: "Reina-Valera 1960", language: "Español" },
  "NVI-ES": { code: "es-nvi", name: "Nueva Versión Internacional", language: "Español" },
  LBLA: { code: "es-lbla", name: "La Biblia de las Américas", language: "Español" },
  LSG: { code: "fr-lsg", name: "Louis Segond 1910", language: "Français" },
  BDS: { code: "fr-bds", name: "Bible du Semeur", language: "Français" },
  LUTH: { code: "de-luth1545", name: "Luther 1545", language: "Deutsch" },
  ARC: { code: "pt-aa", name: "Almeida Atualizada", language: "Português" },
  CUVS: { code: "zh-cuv", name: "Chinese Union Version", language: "中文" },
  KRV: { code: "ko-krv", name: "Korean Revised", language: "한국어" },
  RST: { code: "ru-rst", name: "Russian Synodal", language: "Русский" }
};

const bibleBookRows = [
  ["genesis", "Genesis", 50, "old"], ["exodus", "Exodus", 40, "old"],
  ["leviticus", "Leviticus", 27, "old"], ["numbers", "Numbers", 36, "old"],
  ["deuteronomy", "Deuteronomy", 34, "old"], ["joshua", "Joshua", 24, "old"],
  ["judges", "Judges", 21, "old"], ["ruth", "Ruth", 4, "old"],
  ["1-samuel", "1 Samuel", 31, "old"], ["2-samuel", "2 Samuel", 24, "old"],
  ["1-kings", "1 Kings", 22, "old"], ["2-kings", "2 Kings", 25, "old"],
  ["1-chronicles", "1 Chronicles", 29, "old"], ["2-chronicles", "2 Chronicles", 36, "old"],
  ["ezra", "Ezra", 10, "old"], ["nehemiah", "Nehemiah", 13, "old"],
  ["esther", "Esther", 10, "old"], ["job", "Job", 42, "old"],
  ["psalms", "Psalms", 150, "old"], ["proverbs", "Proverbs", 31, "old"],
  ["ecclesiastes", "Ecclesiastes", 12, "old"], ["song-of-songs", "Song of Songs", 8, "old"],
  ["isaiah", "Isaiah", 66, "old"], ["jeremiah", "Jeremiah", 52, "old"],
  ["lamentations", "Lamentations", 5, "old"], ["ezekiel", "Ezekiel", 48, "old"],
  ["daniel", "Daniel", 12, "old"], ["hosea", "Hosea", 14, "old"],
  ["joel", "Joel", 3, "old"], ["amos", "Amos", 9, "old"],
  ["obadiah", "Obadiah", 1, "old"], ["jonah", "Jonah", 4, "old"],
  ["micah", "Micah", 7, "old"], ["nahum", "Nahum", 3, "old"],
  ["habakkuk", "Habakkuk", 3, "old"], ["zephaniah", "Zephaniah", 3, "old"],
  ["haggai", "Haggai", 2, "old"], ["zechariah", "Zechariah", 14, "old"],
  ["malachi", "Malachi", 4, "old"], ["matthew", "Matthew", 28, "new"],
  ["mark", "Mark", 16, "new"], ["luke", "Luke", 24, "new"],
  ["john", "John", 21, "new"], ["acts", "Acts", 28, "new"],
  ["romans", "Romans", 16, "new"], ["1-corinthians", "1 Corinthians", 16, "new"],
  ["2-corinthians", "2 Corinthians", 13, "new"], ["galatians", "Galatians", 6, "new"],
  ["ephesians", "Ephesians", 6, "new"], ["philippians", "Philippians", 4, "new"],
  ["colossians", "Colossians", 4, "new"], ["1-thessalonians", "1 Thessalonians", 5, "new"],
  ["2-thessalonians", "2 Thessalonians", 3, "new"], ["1-timothy", "1 Timothy", 6, "new"],
  ["2-timothy", "2 Timothy", 4, "new"], ["titus", "Titus", 3, "new"],
  ["philemon", "Philemon", 1, "new"], ["hebrews", "Hebrews", 13, "new"],
  ["james", "James", 5, "new"], ["1-peter", "1 Peter", 5, "new"],
  ["2-peter", "2 Peter", 3, "new"], ["1-john", "1 John", 5, "new"],
  ["2-john", "2 John", 1, "new"], ["3-john", "3 John", 1, "new"],
  ["jude", "Jude", 1, "new"], ["revelation", "Revelation", 22, "new"]
];
const books = new Map(bibleBookRows.map(([normalized, name, chapters, testament]) => [
  normalized, { normalized, name, chapters, testament }
]));
const bookAliases = new Map();
for (const [normalized, item] of books) {
  bookAliases.set(normalized, normalized);
  bookAliases.set(item.name.toLowerCase(), normalized);
  bookAliases.set(item.name.toLowerCase().replaceAll(" ", ""), normalized);
}
for (const [alias, normalized] of Object.entries({
  "1 sam": "1-samuel", "2 sam": "2-samuel", "1 kgs": "1-kings", "2 kgs": "2-kings",
  "1 chr": "1-chronicles", "2 chr": "2-chronicles", "song of solomon": "song-of-songs",
  song: "song-of-songs", psalm: "psalms", ps: "psalms", "1 cor": "1-corinthians",
  "2 cor": "2-corinthians", "1 thess": "1-thessalonians", "2 thess": "2-thessalonians",
  "1 tim": "1-timothy", "2 tim": "2-timothy", "1 pet": "1-peter", "2 pet": "2-peter",
  rev: "revelation", mat: "matthew", matt: "matthew", mt: "matthew", mrk: "mark",
  mk: "mark", luk: "luke", lk: "luke", jn: "john", jhn: "john", isa: "isaiah",
  jer: "jeremiah", ezr: "ezra", neh: "nehemiah", hab: "habakkuk", zeph: "zephaniah",
  hagg: "haggai", zec: "zechariah", mal: "malachi", rom: "romans",
  "first samuel": "1-samuel", "second samuel": "2-samuel", "first kings": "1-kings",
  "second kings": "2-kings", "first chronicles": "1-chronicles",
  "second chronicles": "2-chronicles", "first corinthians": "1-corinthians",
  "second corinthians": "2-corinthians", "first thessalonians": "1-thessalonians",
  "second thessalonians": "2-thessalonians", "first timothy": "1-timothy",
  "second timothy": "2-timothy", "first peter": "1-peter", "second peter": "2-peter",
  "first john": "1-john", "second john": "2-john", "third john": "3-john"
})) bookAliases.set(alias, normalized);

const words = (value) => String(value || "").trim().split(/\s+/).filter(Boolean);
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

async function sidecarPost(path, body) {
  try {
    const response = await fetch(new URL(path, nlpUrl), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60000)
    });
    if (!response.ok) {
      console.error(`NLP sidecar returned ${response.status} for ${path}: ${await response.text()}`);
      return null;
    }
    return await response.json();
  } catch (error) {
    console.error(`NLP sidecar request failed for ${path}:`, error);
    return null;
  }
}

function normalizeBook(value) {
  const normalized = value.toLowerCase().replace(/[.]/g, "").replace(/\s+/g, " ").trim();
  return bookAliases.get(normalized) || bookAliases.get(normalized.replace(/\s+/g, "-")) || null;
}

function parseReference(reference) {
  const match = String(reference).trim().match(/^(.+?)\s+(\d+)(?::(\d+))?$/);
  if (!match) return null;
  const book = normalizeBook(match[1]);
  if (!book) return null;
  return { book, chapter: Number(match[2]), verse: Number(match[3] || 1) };
}

function canonicalReference(reference) {
  const parsed = parseReference(reference);
  if (!parsed) return null;
  const bookName = books.get(parsed.book)?.name;
  if (!bookName) return null;
  const displayName = bookName === "Psalms" ? "Psalm" : bookName;
  return `${displayName} ${parsed.chapter}:${parsed.verse}`;
}

async function bibleGet(path, cacheKey) {
  const cached = await redisClient.get(cacheKey);
  if (cached) return JSON.parse(cached);
  try {
    const response = await fetch(`https://cdn.jsdelivr.net/gh/wldeh/bible-api/bibles/${path}`, {
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) return null;
    const result = await response.json();
    await redisClient.set(cacheKey, JSON.stringify(result), { EX: 2592000 });
    return result;
  } catch (error) {
    console.error("Bible API request failed:", error);
    return null;
  }
}

async function getVerse(reference, version = "KJV") {
  const parsed = parseReference(reference);
  if (!parsed) return null;
  const versionCode = bibleVersions[version]?.code || bibleVersions.KJV.code;
  const cacheKey = `bible:${version}:${reference}`;
  const data = await bibleGet(
    `${versionCode}/books/${parsed.book}/chapters/${parsed.chapter}/verses/${parsed.verse}.json`,
    cacheKey
  );
  if (!data) return null;
  return {
    reference,
    version,
    text: String(data.text || "").trim(),
    book: parsed.book,
    chapter: parsed.chapter,
    verse: parsed.verse
  };
}

async function getVerseVersions(reference, versions = ["ESV", "NIV", "KJV", "MSG"]) {
  const entries = await Promise.all(versions.map(async (version) => {
    const verse = await getVerse(reference, version);
    return verse?.text ? [version, verse.text] : null;
  }));
  return Object.fromEntries(entries.filter(Boolean));
}

async function getChapter(book, chapter, version = "KJV") {
  const normalizedBook = normalizeBook(book);
  if (!normalizedBook || !Number.isInteger(chapter) || chapter < 1) return null;
  const versionCode = bibleVersions[version]?.code || bibleVersions.KJV.code;
  const data = await bibleGet(
    `${versionCode}/books/${normalizedBook}/chapters/${chapter}.json`,
    `bible_chapter:${version}:${normalizedBook}:${chapter}`
  );
  return data ? { book: normalizedBook, chapter, version, verses: data.verses || [] } : null;
}

function extractVerseReferences(value) {
  const references = Array.isArray(value)
    ? value
    : Array.isArray(value?.bible_verses)
      ? value.bible_verses
      : [];
  return [...new Set(references.map((item) => typeof item === "string" ? item : item?.reference)
    .map(canonicalReference)
    .filter(Boolean))];
}

function versePrompt(text, themes, emotions, type, urgency) {
  return `You are a biblical scholar. Suggest five Bible verse references that directly fit this ${type}.
Text: ${JSON.stringify(text.slice(0, 1000))}
Themes: ${themes.join(", ") || "none"}
Emotions: ${emotions.join(", ") || "none"}
Urgency: ${urgency || "normal"}
Choose distinct references, ideally mixing Old and New Testament. Return only a JSON array of references in "Book Chapter:Verse" format.`;
}

function referencesFromDocuments(documents) {
  return documents.flatMap((document) => {
    const entries = [...(document.suggested_verses || []), ...(document.bible_verses || [])];
    return entries.map((entry) => typeof entry === "string"
      ? entry
      : entry?.reference || entry?.verse_reference);
  }).map(canonicalReference).filter(Boolean);
}

async function relatedVerseReferences(type, themes, userId) {
  if (!themes.length) return [];
  const database = getDatabase();
  const themeSignature = [...new Set(themes.map((theme) => String(theme).toLowerCase()))].sort().join("+");
  const legacyCollection = type === "prayer"
    ? "prayer_analysis"
    : type === "reflection"
      ? "reflection_analysis"
      : "sermons";
  const collections = [
    database.collection("verse_suggestions_history"),
    database.collection(legacyCollection)
  ];
  const documents = await Promise.all(collections.map((collection) => collection
    .find({ theme_signature: themeSignature, user_id: { $ne: userId } })
    .sort({ created_at: -1 })
    .limit(10)
    .toArray()));
  return [...new Set(documents.flatMap(referencesFromDocuments))];
}

async function suggestedVerses(themes, emotions, userId, type, text, urgency, llmAnalysis) {
  const relatedReferences = await relatedVerseReferences(type, themes, userId);
  let llmReferences = extractVerseReferences(llmAnalysis);
  if (relatedReferences.length < 3 && !llmReferences.length && text.length > 50) {
    const response = await callLlm(
      text,
      type,
      versePrompt(text, themes, emotions, type, urgency)
    );
    llmReferences = extractVerseReferences(response?.analysis);
  }
  return selectVerses({
    themes,
    emotions,
    urgency,
    userId,
    relatedReferences,
    llmReferences,
    redis: redisClient,
    getVerseVersions
  });
}

function detectIntention(text) {
  const lower = text.toLowerCase();
  if (["thank", "grateful", "praise", "bless"].some((word) => lower.includes(word))) return "thanksgiving";
  if (["forgive", "sorry", "repent", "confess"].some((word) => lower.includes(word))) return "confession";
  if (["help", "heal", "protect", "guide", "provide"].some((word) => lower.includes(word))) return "intercession";
  if (["worship", "glorify", "honor", "adore"].some((word) => lower.includes(word))) return "worship";
  return "petition";
}

function detectUrgency(text) {
  const lower = text.toLowerCase();
  if (["urgent", "emergency", "immediately", "crisis", "desperate", "now"].some((word) => lower.includes(word))) return "urgent";
  if (["soon", "quickly", "asap", "please help"].some((word) => lower.includes(word))) return "high";
  return "normal";
}

function detectGrowthIndicators(text) {
  const lower = text.toLowerCase();
  const patterns = {
    "self-awareness": ["realize", "understand", "learned", "noticed", "aware", "recognize"],
    gratitude: ["grateful", "thankful", "appreciate", "blessed", "fortunate"],
    emotional_regulation: ["calm", "controlled", "managed", "processed", "handled"],
    faith_growth: ["faith", "trust", "believe", "grow", "stronger", "deeper"],
    self_compassion: ["forgive myself", "grace", "kind to myself", "patient with myself"],
    perspective_shift: ["see now", "realize that", "understand why", "perspective"],
    prayer_consistency: ["daily", "regularly", "habit", "consistent", "routine"]
  };
  return Object.entries(patterns)
    .filter(([, values]) => values.some((word) => lower.includes(word)))
    .map(([name]) => name)
    .slice(0, 5);
}

function buildPrompt(text, type) {
  return `Analyze this ${type} and return ONLY valid JSON with emotions, themes, intention, urgency, primary_emotion and explanation.\n${type} text:\n${JSON.stringify(text)}`;
}

async function callLlm(text, type, promptOverride) {
  const providers = [
    process.env.GROQ_API_KEY && {
      provider: "groq",
      url: "https://api.groq.com/openai/v1/chat/completions",
      key: process.env.GROQ_API_KEY,
      headers: (key) => ({ authorization: `Bearer ${key}` }),
      body: (prompt) => ({
        model: "llama-3.1-70b-versatile",
        messages: [{ role: "system", content: "Return only valid JSON." }, { role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 500
      }),
      extract: (data) => data.choices?.[0]?.message?.content
    },
    process.env.GEMINI_API_KEY && {
      provider: "gemini",
      url: `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${process.env.GEMINI_API_KEY}`,
      headers: () => ({}),
      body: (prompt) => ({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 500 } }),
      extract: (data) => data.candidates?.[0]?.content?.parts?.[0]?.text
    },
    process.env.MISTRAL_API_KEY && {
      provider: "mistral",
      url: "https://api.mistral.ai/v1/chat/completions",
      key: process.env.MISTRAL_API_KEY,
      headers: (key) => ({ authorization: `Bearer ${key}` }),
      body: (prompt) => ({
        model: "mistral-small-latest",
        messages: [{ role: "system", content: "Return only valid JSON." }, { role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 500
      }),
      extract: (data) => data.choices?.[0]?.message?.content
    }
  ].filter(Boolean);

  for (const provider of providers) {
    try {
      const response = await fetch(provider.url, {
        method: "POST",
        headers: { "content-type": "application/json", ...provider.headers(provider.key) },
        body: JSON.stringify(provider.body(promptOverride || buildPrompt(text, type))),
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) continue;
      let raw = provider.extract(await response.json())?.trim();
      if (!raw) continue;
      if (raw.startsWith("```")) raw = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
      return { analysis: JSON.parse(raw), provider: provider.provider };
    } catch (error) {
      console.error(`${provider.provider} analysis failed:`, error);
    }
  }
  return null;
}

function mergeAnalysis(nlp, llm, text) {
  const themes = [...new Set([...(nlp.themes || []), ...(llm?.analysis?.themes || [])])].slice(0, 5);
  const emotions = llm?.analysis?.emotions?.length
    ? llm.analysis.emotions.slice(0, 3)
    : (nlp.emotions || []).slice(0, 3);
  return {
    sentiment: nlp.sentiment,
    emotions,
    themes,
    word_count: nlp.word_count ?? words(text).length,
    complexity_score: nlp.complexity_score ?? 50,
    intention: llm?.analysis?.intention || detectIntention(text),
    urgency: llm?.analysis?.urgency || detectUrgency(text),
    ...(llm?.analysis?.explanation ? { explanation: llm.analysis.explanation } : {})
  };
}

async function analyze({ req, res, next, type }) {
  const text = req.body?.text;
  const userId = req.query.user_id;
  const idKey = `${type}_id`;
  const recordId = req.query[idKey] || null;
  if (typeof text !== "string" || text.length < 1 || text.length > 10000) {
    return res.status(422).json({ detail: "text must contain between 1 and 10000 characters" });
  }
  if (typeof userId !== "string" || !userId) return res.status(422).json({ detail: "user_id is required" });
  const start = Date.now();
  const cacheKey = `analysis:exact:${sha256(text)}`;

  try {
    let result = null;
    const cached = await redisClient.get(cacheKey);
    if (cached) result = JSON.parse(cached);

    let llm = null;
    let nlp = null;
    if (!result) {
      nlp = await sidecarPost("/nlp/analyze", { text });
      if (!nlp) return res.status(503).json({ detail: "NLP analysis service unavailable" });
      if (type === "reflection" && Array.isArray(req.body.emotions)) {
        const selected = new Set(req.body.emotions);
        nlp.emotions = (nlp.emotions || []).map((item) => selected.has(item.emotion)
          ? { ...item, confidence: Math.min(1, Number(item.confidence || 0) + 0.2) }
          : item
        ).sort((left, right) => right.confidence - left.confidence);
      }
      const avgConfidence = (nlp.emotions || []).slice(0, 3)
        .reduce((sum, item) => sum + Number(item.confidence || 0), 0) /
        Math.min(3, (nlp.emotions || []).length || 1);
      if (avgConfidence < confidenceThreshold || !nlp.themes?.length || words(text).length > 100) {
        llm = await callLlm(text, type);
      }
      result = mergeAnalysis(nlp, llm, text);
      await redisClient.set(cacheKey, JSON.stringify(result), { EX: 86400 });
    }

    const themes = result.themes || [];
    const emotions = (result.emotions || []).map((item) => item.emotion);
    const verses = await suggestedVerses(
      themes,
      emotions,
      userId,
      type,
      text,
      result.urgency,
      llm?.analysis
    );
    result.bible_verses = verses;
    if (type === "reflection") {
      result.primary_emotion = result.emotions?.[0]?.emotion || "peaceful";
      result.growth_indicators = detectGrowthIndicators(text);
    }
    if (type === "sermon") {
      result.sermon_title = req.body.title ?? null;
      result.preacher = req.body.preacher ?? null;
      result.church = req.body.church ?? null;
    }
    result.processing_time_ms = Date.now() - start;
    result.cache_hit = Boolean(cached);
    const verseLlmUsed = verses.some((verse) => verse.source === "llm");
    result.llm_used = Boolean(llm) || verseLlmUsed;
    result.provider = llm?.provider || (verseLlmUsed ? "llm" : cached ? "cache" : "rules");

    const collectionName = `${type}_analysis`;
    const database = getDatabase();
    const themeSignature = [...new Set(themes.map((theme) => String(theme).toLowerCase()))].sort().join("+");
    const verseHistoryDocument = {
      user_id: userId,
      analysis_type: type,
      themes,
      theme_signature: themeSignature,
      emotions: result.emotions || [],
      suggested_verses: verses,
      llm_provider: result.provider,
      created_at: new Date()
    };
    await database.collection("verse_suggestions_history").insertOne(verseHistoryDocument);
    if (recordId) {
      await database.collection(collectionName).insertOne({
        user_id: userId,
        [`${type}_id`]: recordId,
        text,
        themes,
        theme_signature: themeSignature,
        emotions: result.emotions || [],
        suggested_verses: verses,
        llm_provider: result.provider,
        created_at: new Date()
      });
    }
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

app.get("/", (_req, res) => {
  res.json({
    service: "Sanctuary AI/ML",
    version: "1.0.0",
    status: "running",
    nlp_sidecar: nlpUrl
  });
});

app.get("/health/live", (_req, res) => {
  return res.json({ status: "live" });
});

app.get("/health/ready", (_req, res) => {
  const nlpPeer = nlpSidecarMonitor.getState();
  const ready = nlpPeer.status === "connected";
  return res.status(ready ? 200 : 503).json({
    status: ready ? "ready" : "degraded",
    nlp: ready ? "connected" : "disconnected",
    nlp_error: nlpPeer.error
  });
});

app.get("/health", async (_req, res) => {
  let database = "disconnected";
  let cache = "disconnected";
  const backendPeer = backendPeerMonitor.getState();
  const nlpPeer = nlpSidecarMonitor.getState();
  const backend = backendPeer.status === "connected" ? "connected" : "disconnected";
  const nlp = nlpPeer.status === "connected" ? "connected" : "disconnected";
  try {
    await getDatabase().command({ ping: 1 });
    database = "connected";
  } catch (error) {
    console.error("AI/ML MongoDB health check failed:", error);
  }
  try {
    await redisClient.ping();
    cache = "connected";
  } catch (error) {
    console.error("AI/ML Redis health check failed:", error);
  }
  const healthy = database === "connected" && cache === "connected" &&
    nlp === "connected" && backend === "connected";
  return res.status(healthy ? 200 : 503).json({
    status: healthy ? "healthy" : "degraded",
    database,
    cache,
    nlp,
    nlp_error: nlpPeer.error,
    backend,
    backend_error: backendPeer.error,
    verse_library: "initialized"
  });
});

app.use("/api/analyze", (req, res, next) => {
  const backendPeer = backendPeerMonitor.getState();
  if (req.method === "POST" && backendPeer.status !== "connected") {
    return res.status(503).json({
      detail: `Backend handshake is ${backendPeer.status === "unknown" ? "not established" : "lost"}`
    });
  }
  return next();
});

app.post("/api/analyze/prayer", (req, res, next) => analyze({ req, res, next, type: "prayer" }));
app.post("/api/analyze/reflection", (req, res, next) => analyze({ req, res, next, type: "reflection" }));
app.post("/api/analyze/sermon", (req, res, next) => analyze({ req, res, next, type: "sermon" }));

app.post("/api/analyze/text/check", async (req, res) => {
  const text = req.body?.text;
  if (typeof text !== "string" || text.length < 1 || text.length > 5000) {
    return res.status(422).json({ detail: "text must contain between 1 and 5000 characters" });
  }
  const result = await sidecarPost("/nlp/check", {
    text,
    include_phrases: req.body.include_phrases ?? true,
    include_intents: req.body.include_intents ?? true
  });
  if (!result) return res.status(503).json({ detail: "Text check service unavailable" });
  return res.json(result);
});

app.get("/api/analyze/cache-stats", async (_req, res, next) => {
  try {
    const counts = await Promise.all([
      getDatabase().collection("prayer_analysis").countDocuments({}),
      getDatabase().collection("reflection_analysis").countDocuments({}),
      getDatabase().collection("verse_suggestions_history").countDocuments({})
    ]);
    const keys = [];
    for await (const key of redisClient.scanIterator({ MATCH: "analysis:exact:*", COUNT: 100 })) keys.push(key);
    return res.json({
      cache: { patterns_learned: 0, cached_analyses: keys.length },
      database: {
        prayer_analyses_stored: counts[0],
        reflection_analyses_stored: counts[1],
        unique_verses_tracked: counts[2]
      },
      system_status: "Learning and improving with every use"
    });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/bible/versions", (_req, res) => {
  return res.json(Object.entries(bibleVersions).map(([code, value]) => ({
    code, name: value.name, language: value.language, version_code: value.code
  })));
});

app.get("/api/bible/books", (_req, res) => {
  const aliasesByBook = new Map();
  for (const [alias, normalized] of bookAliases) {
    if (!aliasesByBook.has(normalized)) aliasesByBook.set(normalized, []);
    if (alias !== normalized && !aliasesByBook.get(normalized).includes(alias)) aliasesByBook.get(normalized).push(alias);
  }
  return res.json([...books.values()].map((book) => ({
    ...book, aliases: aliasesByBook.get(book.normalized) || []
  })));
});

app.post("/api/bible/references", (req, res) => {
  const text = req.body?.text;
  if (typeof text !== "string" || text.length < 1 || text.length > 10000) {
    return res.status(422).json({ detail: "text must contain between 1 and 10000 characters" });
  }
  const names = [...new Set([
    ...[...books.values()].map((book) => book.name),
    ...[...bookAliases.keys()].map((alias) => alias.replaceAll("-", " "))
  ])].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`\\b(?:${names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\s+\\d+(?::\\d+(?:-\\d+)?)?`, "gi");
  return res.json({ references: [...new Set(text.match(pattern) || [])] });
});

app.get("/api/bible/verse", async (req, res) => {
  const reference = req.query.reference;
  const version = String(req.query.version || "KJV").toUpperCase();
  if (typeof reference !== "string" || !reference) return res.status(422).json({ detail: "reference is required" });
  if (req.query.versions !== undefined) {
    const requested = String(req.query.versions).split(",").map((value) => value.trim().toUpperCase()).filter(Boolean);
    if (!requested.length) return res.status(400).json({ detail: "Invalid versions list" });
    const versions = {};
    for (const item of requested) {
      const verse = await getVerse(reference, item);
      if (verse) versions[item] = verse.text;
    }
    if (!Object.keys(versions).length) return res.status(404).json({ detail: "Bible verse not found" });
    return res.json({ reference, versions });
  }
  const verse = await getVerse(reference, version);
  if (!verse) return res.status(404).json({ detail: "Bible verse not found" });
  return res.json(verse);
});

app.get("/api/bible/chapter", async (req, res) => {
  const book = req.query.book;
  const chapter = Number(req.query.chapter);
  const version = String(req.query.version || "KJV").toUpperCase();
  if (typeof book !== "string" || !book || !Number.isInteger(chapter) || chapter < 1) {
    return res.status(422).json({ detail: "book and a positive chapter are required" });
  }
  const result = await getChapter(book, chapter, version);
  if (!result) return res.status(404).json({ detail: "Bible chapter not found" });
  return res.json(result);
});

app.post("/api/analyze/affirmations/generate", async (req, res, next) => {
  try {
    const {
      user_id: userId,
      preference = "both",
      profile = {},
      seasons,
      force_regenerate: forceRegenerate = false
    } = req.body || {};
    if (typeof userId !== "string" || !userId) return res.status(422).json({ detail: "user_id is required" });
    const result = await generateDailyAffirmations({
      userId,
      preference,
      profile,
      seasons,
      forceRegenerate,
      database: getDatabase(),
      redis: redisClient,
      callLlm: (prompt, type) => callLlm("", type, prompt),
      getVerseVersions
    });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error("AI/ML API error:", error);
  if (res.headersSent) return;
  res.status(500).json({ detail: "Internal server error" });
});
