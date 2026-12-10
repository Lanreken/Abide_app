const verseLibrary = {
  faith: ["Hebrews 11:1", "Proverbs 3:5", "James 1:5"],
  hope: ["Romans 15:13", "Jeremiah 29:11", "Psalm 42:11"],
  peace: ["John 14:27", "Philippians 4:6", "Isaiah 26:3"],
  healing: ["James 5:15", "Psalm 147:3", "Jeremiah 17:14"],
  anxiety: ["Philippians 4:6", "1 Peter 5:7", "Matthew 6:34"],
  strength: ["Philippians 4:13", "Isaiah 40:31", "2 Corinthians 12:9"],
  love: ["Romans 8:38", "1 John 4:19", "John 3:16"],
  gratitude: ["1 Thessalonians 5:18", "Psalm 100:4", "Colossians 3:15"],
  guidance: ["Proverbs 3:5", "Psalm 32:8", "James 1:5"],
  family: ["Joshua 24:15", "Psalm 127:3", "Ephesians 6:4"],
  grief: ["Matthew 5:4", "Psalm 34:18", "Revelation 21:4"],
  protection: ["Psalm 91:1", "Psalm 121:7", "Isaiah 41:10"],
  provision: ["Philippians 4:19", "Matthew 6:33", "Psalm 37:25"],
  finances: ["Matthew 6:33", "Philippians 4:19", "Proverbs 3:9"],
  relationship: ["1 Corinthians 13:4", "Colossians 3:13", "Ephesians 4:32"],
  work: ["Colossians 3:23", "Proverbs 16:3", "Psalm 90:17"],
  wisdom: ["James 1:5", "Proverbs 2:6", "Proverbs 3:13"],
  forgiveness: ["1 John 1:9", "Ephesians 4:32", "Matthew 6:14"],
  salvation: ["John 3:16", "Romans 10:9", "Ephesians 2:8"]
};

const emotionThemes = {
  anxious: ["anxiety", "peace", "protection"],
  worried: ["anxiety", "peace", "provision"],
  sad: ["grief", "hope", "love"],
  lonely: ["love", "family", "hope"],
  angry: ["forgiveness", "peace", "relationship"],
  confused: ["guidance", "wisdom", "faith"],
  tired: ["strength", "peace", "hope"],
  fearful: ["protection", "faith", "peace"],
  peaceful: ["peace", "gratitude"],
  hopeful: ["hope", "faith", "strength"],
  grateful: ["gratitude", "love"],
  joyful: ["gratitude", "love", "hope"]
};

const fallbackReferences = ["Psalm 23:1", "John 14:27", "Romans 8:28"];
const verseThemes = new Map();

for (const [theme, references] of Object.entries(verseLibrary)) {
  for (const reference of references) {
    const themes = verseThemes.get(reference) || new Set();
    themes.add(theme);
    verseThemes.set(reference, themes);
  }
}

function uniqueReferences(references) {
  const seen = new Set();
  return (references || [])
    .filter((reference) => typeof reference === "string")
    .map((reference) => reference.trim().replace(/\s+/g, " "))
    .filter((reference) => {
      const key = reference.toLowerCase();
      if (!reference || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function themesForEmotions(emotions) {
  return (emotions || []).flatMap((emotion) => emotionThemes[String(emotion).toLowerCase()] || []);
}

async function scoreReference(reference, context, redis, source) {
  const themes = verseThemes.get(reference) || new Set();
  let score = context.themes.filter((theme) => themes.has(theme)).length * 3;
  score += context.emotionThemes.filter((theme) => themes.has(theme)).length * 2;
  if (context.urgency === "urgent" && ["strength", "protection", "healing"].some((theme) => themes.has(theme))) {
    score += 2;
  }
  if (source === "llm") score += 3.5;
  if (source === "database") score += 2.5;

  const rawPopularity = Number(await redis.get(`verse_popularity:${reference}`) || 0);
  const popularity = Number.isFinite(rawPopularity) ? rawPopularity : 0;
  score -= Math.log1p(Math.max(0, popularity)) / 10;

  return score;
}

export async function selectVerses({
  themes = [],
  emotions = [],
  urgency = "normal",
  userId,
  relatedReferences = [],
  llmReferences = [],
  redis,
  getVerseVersions,
  count = 3
}) {
  const normalizedLlmReferences = uniqueReferences(llmReferences);
  const normalizedRelatedReferences = uniqueReferences(relatedReferences);
  const normalizedThemes = themes.map((theme) => String(theme).toLowerCase());
  const emotionalThemes = themesForEmotions(emotions);
  const referenceThemes = [...new Set([...normalizedThemes, ...emotionalThemes])];
  const libraryReferences = referenceThemes.flatMap((theme) => verseLibrary[theme] || []);
  const candidateReferences = uniqueReferences([
    ...normalizedLlmReferences,
    ...normalizedRelatedReferences,
    ...libraryReferences,
    ...fallbackReferences
  ]);
  const sourceByReference = new Map();
  const llmSet = new Set(normalizedLlmReferences.map((reference) => reference.toLowerCase()));
  const relatedSet = new Set(normalizedRelatedReferences.map((reference) => reference.toLowerCase()));

  for (const reference of candidateReferences) {
    if (llmSet.has(reference.toLowerCase())) sourceByReference.set(reference, "llm");
    else if (relatedSet.has(reference.toLowerCase())) sourceByReference.set(reference, "database");
    else sourceByReference.set(reference, "library");
  }

  const history = userId
    ? new Set((await redis.sMembers(`verse_history:${userId}`)).map((reference) => reference.toLowerCase()))
    : new Set();
  let available = candidateReferences.filter((reference) => !history.has(reference.toLowerCase()));

  if (!available.length) {
    const popularity = await Promise.all(candidateReferences.map(async (reference) => ({
      reference,
      count: Number(await redis.get(`verse_popularity:${reference}`) || 0)
    })));
    available = popularity
      .sort((left, right) => (Number.isFinite(left.count) ? left.count : 0) -
        (Number.isFinite(right.count) ? right.count : 0))
      .map(({ reference }) => reference);
  }

  const context = {
    themes: normalizedThemes,
    emotionThemes: emotionalThemes,
    urgency: String(urgency || "normal").toLowerCase()
  };
  const scored = await Promise.all(available.map(async (reference, index) => ({
    reference,
    index,
    score: await scoreReference(reference, context, redis, sourceByReference.get(reference))
  })));
  scored.sort((left, right) => right.score - left.score || left.index - right.index);

  const fetched = await Promise.all(scored.slice(0, Math.max(1, count)).map(async (candidate) => ({
    ...candidate,
    versions: await getVerseVersions(candidate.reference)
  })));
  const results = fetched.filter((candidate) => candidate.versions && Object.keys(candidate.versions).length)
    .map((candidate) => {
    const denominator = Math.max(1, normalizedThemes.length * 3 + emotionalThemes.length * 2 + 5);
    return {
      reference: candidate.reference,
      versions: candidate.versions,
      relevance_score: Number(Math.max(0, Math.min(1, candidate.score / denominator)).toFixed(2)),
      source: sourceByReference.get(candidate.reference) || "library"
    };
  });

  if (userId && results.length) {
    const selectedReferences = results.map(({ reference }) => reference);
    const historyKey = `verse_history:${userId}`;
    await redis.sAdd(historyKey, selectedReferences);
    await redis.expire(historyKey, 86400 * 30);
    await Promise.all(selectedReferences.map((reference) => redis.incr(`verse_popularity:${reference}`)));
  }

  return results;
}

export function getVerseThemes() {
  return verseLibrary;
}
