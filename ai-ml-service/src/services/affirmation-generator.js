import { ObjectId } from "mongodb";

const secularExcludedThemes = new Set(["prayer", "faith", "worship", "salvation", "grace"]);
const secularBeliefs = new Set(["general", "secular", "none"]);
const scripturePreferences = new Set(["bible", "scripture", "verses", "bible_verses", "scripture_verses"]);

function normalizeText(value, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}

function normalizeList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    if (typeof item === "string") return item.trim().toLowerCase();
    if (item && typeof item.emotion === "string") return item.emotion.trim().toLowerCase();
    return "";
  }).filter(Boolean);
}

function mostCommon(values, fallback, limit) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, limit)
    .map(([value]) => value)
    .concat(counts.size ? [] : fallback);
}

function mergeEmotions(recentEmotions, currentMood) {
  const moods = Array.isArray(currentMood)
    ? currentMood
    : typeof currentMood === "string"
      ? currentMood.split(",")
      : [];
  return [...new Set([...normalizeList(recentEmotions), ...normalizeList(moods)])];
}

export function buildSeasonStyle(profile = {}) {
  const rawSeasons = Array.isArray(profile.seasons)
    ? profile.seasons
    : typeof profile.seasons === "string"
      ? [profile.seasons]
      : [];
  const seasons = rawSeasons
    .filter((season) => typeof season === "string")
    .map((season) => season.trim().toLowerCase())
    .filter(Boolean);
  const style = {
    tone: "hopeful and encouraging",
    grammar: "clear and gentle",
    english_context: "modern devotional and conversational",
    faith_style: "christian",
    scripture_preference: "moderate",
    noted_seasons: seasons.slice(0, 3).join(", ")
  };
  if (!seasons.length) return style;

  const struggleSeasons = new Set(["difficult season", "doubt", "confused", "lost", "grieving", "anxious", "burnout"]);
  const explorationSeasons = new Set(["exploring faith", "curious", "seeking faith", "open to belief", "spiritual seeker"]);

  if (seasons.some((season) => struggleSeasons.has(season))) {
    style.tone = "compassionate and steady";
    style.grammar = "gentle and reassuring";
    style.english_context = "supportive encouragement";
    style.scripture_preference = "supportive";
  }
  if (seasons.includes("new believer")) {
    style.tone = "reassuring and welcoming";
    style.grammar = "simple and clear";
    style.english_context = "warm devotional";
    style.scripture_preference = "introductory";
  }
  if (seasons.some((season) => ["mature believer", "growing in faith"].includes(season))) {
    style.tone = "confident and rooted";
    style.grammar = "thoughtful and steady";
    style.english_context = "reflective devotional";
    style.scripture_preference = "scripture-rich";
  }
  if (seasons.some((season) => explorationSeasons.has(season))) {
    style.tone = "curious and gentle";
    style.grammar = "open and inviting";
    style.english_context = "spiritual but non-dogmatic";
    style.faith_style = "spiritual";
    style.scripture_preference = "optional";
  }

  if (secularBeliefs.has(String(profile.belief_type || "").toLowerCase())) {
    style.faith_style = "neutral";
    style.scripture_preference = "none";
    style.tone = "encouraging and grounded";
    style.english_context = "direct and uplifting";
  }
  if (seasons.length >= 3 && seasons.some((season) => struggleSeasons.has(season))) {
    style.tone = "compassionate, steady, and hopeful";
    style.grammar = "warm and supportive";
  }
  return style;
}

async function loadProfile(database, userId) {
  const query = ObjectId.isValid(userId) ? { _id: new ObjectId(userId) } : { _id: userId };
  const user = await database.collection("users").findOne(query);
  const preferences = user?.preferences && typeof user.preferences === "object" ? user.preferences : {};
  return {
    ...preferences,
    ...(user?.affirmation_preference ? { affirmation_preference: user.affirmation_preference } : {})
  };
}

async function loadRecentData(database, userId, now) {
  const since = new Date(now.getTime() - 7 * 86400 * 1000);
  const findRecent = async (collectionName, limit) => database.collection(collectionName)
    .find({ user_id: userId, is_deleted: { $ne: true }, created_at: { $gte: since } })
    .sort({ created_at: -1 })
    .limit(limit)
    .toArray();
  const [prayers, reflections, sermons] = await Promise.all([
    findRecent("prayers", 20),
    findRecent("reflections", 20),
    findRecent("sermons", 10)
  ]);
  const themes = [
    ...prayers.flatMap((item) => normalizeList(item.themes)),
    ...reflections.flatMap((item) => normalizeList(item.themes)),
    ...sermons.flatMap((item) => normalizeList(item.themes))
  ];
  const emotions = reflections.flatMap((item) => normalizeList(item.emotions));
  return {
    topThemes: mostCommon(themes, ["faith", "hope", "growth"], 5),
    topEmotions: mostCommon(emotions, ["peaceful", "hopeful"], 3),
    prayerCount: prayers.length,
    reflectionCount: reflections.length,
    sermonCount: sermons.length
  };
}

function spiritualPrompt({ profile, userData, seasonStyle, themes, emotions, useScripture }) {
  const seasons = Array.isArray(profile.seasons) ? profile.seasons.join(", ") : profile.seasons || "not specified";
  return `Create a personalized spiritual affirmation for this user.
Life seasons: ${seasons}
Recent themes: ${themes.join(", ")}
Recent emotions: ${emotions.join(", ") || "peaceful, hopeful"}
Belief profile: ${profile.belief_type || "christian"}
Spiritual preference: ${profile.spiritual_preference || "bible"}
Tone: ${seasonStyle.tone}
Context: ${seasonStyle.english_context}
Issue: ${profile.issue_description || profile.major_need || "a personal challenge"}
Goal: ${profile.goal_description || "to grow and find peace"}
Recent activity: ${userData.prayerCount} prayers, ${userData.reflectionCount} reflections, ${userData.sermonCount} sermons in the last week.
Write one or two direct, encouraging sentences that address the issue and goal. ${
    useScripture
      ? "Include one relevant Bible verse reference in the JSON field verse_reference."
      : "Do not include scripture, a Bible reference, or God-centered language."
  }
Return only JSON: {"affirmation":"...", "verse_reference":${useScripture ? '"Book Chapter:Verse"' : "null"}}`;
}

function generalPrompt({ profile, userData, seasonStyle, themes, emotions }) {
  const seasons = Array.isArray(profile.seasons) ? profile.seasons.join(", ") : profile.seasons || "not specified";
  return `Create a secular affirmation with no religious language, Bible verses, or mentions of God.
Life seasons: ${seasons}
Recent themes: ${themes.join(", ")}
Recent emotions: ${emotions.join(", ") || "calm, hopeful"}
Tone: ${seasonStyle.tone}
Context: ${seasonStyle.english_context}
Issue: ${profile.issue_description || profile.major_need || "a personal challenge"}
Goal: ${profile.goal_description || "to grow and move forward"}
Recent activity: ${userData.prayerCount} prayers, ${userData.reflectionCount} reflections, ${userData.sermonCount} sermons in the last week.
Write one or two personal, positive sentences that address the issue, goal, and emotions.
Return only JSON: {"affirmation":"..."}`;
}

function parseGeneratedText(result) {
  if (!result) return null;
  const value = result.analysis;
  if (value && typeof value === "object" && !Array.isArray(value)) return value;
  if (typeof value !== "string") return null;
  const text = value.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function fallbackIssue(profile) {
  return normalizeText(profile.issue_description || profile.major_need, "a personal challenge").slice(0, 160);
}

function fallbackGoal(profile, spiritual) {
  return normalizeText(profile.goal_description, spiritual ? "to grow and find peace" : "to grow and move forward").slice(0, 160);
}

function fallbackVerse(themes) {
  const referenceByTheme = {
    healing: "Psalm 147:3",
    peace: "John 14:27",
    strength: "Isaiah 40:31",
    gratitude: "1 Thessalonians 5:18",
    guidance: "Proverbs 3:5",
    provision: "Philippians 4:19",
    grief: "Matthew 5:4"
  };
  return themes.map((theme) => referenceByTheme[theme]).find(Boolean) || "Jeremiah 29:11";
}

async function makeSpiritualAffirmation({
  profile, userData, seasonStyle, themes, emotions, callLlm, getVerseVersions
}) {
  const spiritualPreference = String(profile.spiritual_preference || "bible").toLowerCase();
  const beliefType = String(profile.belief_type || "christian").toLowerCase();
  let useScripture = scripturePreferences.has(spiritualPreference) || beliefType === "christian";
  if (seasonStyle.scripture_preference === "none") useScripture = false;
  if (beliefType === "spiritual" && ["god_language", "soft"].includes(spiritualPreference)) useScripture = false;

  const generatedResult = await callLlm(
    spiritualPrompt({ profile, userData, seasonStyle, themes, emotions, useScripture }),
    "prayer"
  );
  const generated = parseGeneratedText(generatedResult);
  let verseReference = useScripture && typeof generated?.verse_reference === "string"
    ? generated.verse_reference.trim()
    : null;
  if (useScripture && !verseReference) verseReference = fallbackVerse(themes);
  const verseText = verseReference ? await getVerseVersions(verseReference, ["ESV", "NIV", "MSG"]) : null;

  const issue = fallbackIssue(profile);
  const goal = fallbackGoal(profile, true);
  return {
    affirmation: normalizeText(generated?.affirmation) ||
      `God is with you as you navigate ${issue}, and you can take one faithful step toward ${goal} today.`,
    verse_reference: verseReference,
    verse_text: verseReference ? verseText : null,
    type: "spiritual",
    based_on_themes: themes,
    generated_by: generated?.affirmation ? generatedResult?.provider || "llm" : "fallback"
  };
}

async function makeGeneralAffirmation({
  profile, userData, seasonStyle, themes, emotions, callLlm
}) {
  const secularThemes = themes.filter((theme) => !secularExcludedThemes.has(theme));
  if (!secularThemes.length) secularThemes.push("growth", "strength", "confidence");
  const generatedResult = await callLlm(
    generalPrompt({ profile, userData, seasonStyle, themes: secularThemes, emotions }),
    "reflection"
  );
  const generated = parseGeneratedText(generatedResult);
  const issue = fallbackIssue(profile);
  const goal = fallbackGoal(profile, false);
  return {
    affirmation: normalizeText(generated?.affirmation) ||
      `You can meet ${issue} with patience and take one practical step toward ${goal} today.`,
    verse_reference: null,
    verse_text: null,
    type: "general",
    based_on_themes: secularThemes,
    generated_by: generated?.affirmation ? generatedResult?.provider || "llm" : "fallback"
  };
}

export async function generateDailyAffirmations({
  userId,
  preference = "both",
  profile = {},
  seasons,
  forceRegenerate = false,
  database,
  redis,
  callLlm,
  getVerseVersions,
  now = new Date()
}) {
  if (!userId) throw new TypeError("userId is required");

  const date = now.toISOString().slice(0, 10);
  const cacheKey = `affirmations:${userId}:${date}:${preference}`;
  if (!forceRegenerate) {
    const cached = await redis.get(cacheKey);
    if (cached) return typeof cached === "string" ? JSON.parse(cached) : cached;
  }

  const savedProfile = await loadProfile(database, userId);
  const mergedProfile = { ...savedProfile, ...profile };
  if (Array.isArray(seasons) && seasons.length) mergedProfile.seasons = seasons;

  let selectedPreference = mergedProfile.affirmation_preference || preference;
  const beliefType = String(mergedProfile.belief_type || "").toLowerCase();
  if (secularBeliefs.has(beliefType) && ["both", "spiritual"].includes(selectedPreference)) {
    selectedPreference = "general";
  }
  if (!["both", "spiritual", "general"].includes(selectedPreference)) selectedPreference = "both";

  const userData = await loadRecentData(database, userId, now);
  const profileEmotions = mergeEmotions(userData.topEmotions, mergedProfile.current_mood);
  const seasonStyle = buildSeasonStyle(mergedProfile);
  const result = {
    date,
    user_preference: selectedPreference,
    belief_type: beliefType || "unknown",
    season_style: seasonStyle
  };

  if (["both", "spiritual"].includes(selectedPreference)) {
    result.spiritual = await makeSpiritualAffirmation({
      profile: mergedProfile,
      userData,
      seasonStyle,
      themes: userData.topThemes,
      emotions: profileEmotions,
      callLlm,
      getVerseVersions
    });
  }
  if (["both", "general"].includes(selectedPreference)) {
    result.general = await makeGeneralAffirmation({
      profile: mergedProfile,
      userData,
      seasonStyle,
      themes: userData.topThemes,
      emotions: profileEmotions,
      callLlm
    });
  }

  await database.collection("generated_affirmations").insertOne({
    user_id: userId,
    date,
    preference: result.user_preference,
    spiritual: result.spiritual,
    general: result.general,
    viewed: false,
    created_at: now
  });
  await redis.set(cacheKey, JSON.stringify(result), { EX: 86400 });
  return result;
}
