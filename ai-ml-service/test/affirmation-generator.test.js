import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSeasonStyle, generateDailyAffirmations } from "../src/services/affirmation-generator.js";

function createDatabase({ user, prayers = [], reflections = [], sermons = [] }) {
  const documents = { prayers, reflections, sermons };
  const inserted = [];
  return {
    inserted,
    collection(name) {
      return {
        async findOne() {
          return name === "users" ? user : null;
        },
        find() {
          let limit = Infinity;
          const cursor = {
            sort() {
              return cursor;
            },
            limit(value) {
              limit = value;
              return cursor;
            },
            async toArray() {
              return (documents[name] || []).slice(0, limit);
            }
          };
          return cursor;
        },
        async insertOne(document) {
          inserted.push({ collection: name, document });
        }
      };
    }
  };
}

function createRedis() {
  const values = new Map();
  return {
    values,
    async get(key) {
      return values.get(key) || null;
    },
    async set(key, value) {
      values.set(key, value);
    }
  };
}

test("affirmations personalize secular output, respect belief preference, and cache the result", async () => {
  const database = createDatabase({
    user: {
      preferences: {
        belief_type: "general",
        issue_description: "a difficult job search",
        goal_description: "find steady work",
        seasons: ["burnout"]
      },
      affirmation_preference: "both"
    },
    prayers: [{ themes: ["provision", "hope"] }],
    reflections: [{ themes: ["hope"], emotions: [{ emotion: "anxious" }] }]
  });
  const redis = createRedis();
  let llmCalls = 0;
  const options = {
    userId: "test-user",
    preference: "both",
    database,
    redis,
    now: new Date("2026-12-07T10:00:00.000Z"),
    callLlm: async (prompt) => {
      llmCalls += 1;
      assert.match(prompt, /difficult job search/);
      assert.match(prompt, /hope/);
      return {
        analysis: { affirmation: "You can take a steady step toward meaningful work." },
        provider: "groq"
      };
    },
    getVerseVersions: async () => ({})
  };

  const first = await generateDailyAffirmations(options);
  const second = await generateDailyAffirmations(options);

  assert.equal(first.user_preference, "general");
  assert.equal(first.spiritual, undefined);
  assert.match(first.general.affirmation, /steady step/);
  assert.deepEqual(first.general.based_on_themes, ["hope", "provision"]);
  assert.equal(first.general.generated_by, "groq");
  assert.equal(first.season_style.tone, "encouraging and grounded");
  assert.deepEqual(second, first);
  assert.equal(llmCalls, 1);
  assert.equal(database.inserted.length, 1);
});

test("spiritual affirmations use season tone and include requested scripture text", async () => {
  const database = createDatabase({
    user: { preferences: { belief_type: "christian", seasons: ["grieving"] } },
    reflections: [{ themes: ["grief"], emotions: ["sad"] }]
  });
  const result = await generateDailyAffirmations({
    userId: "user-2",
    preference: "spiritual",
    database,
    redis: createRedis(),
    now: new Date("2026-12-07T10:00:00.000Z"),
    callLlm: async () => ({
      analysis: {
        affirmation: "God is near as you walk through grief.",
        verse_reference: "Psalm 34:18"
      },
      provider: "gemini"
    }),
    getVerseVersions: async (reference, versions) => ({
      [versions[0]]: `${reference} text`
    })
  });

  assert.equal(result.spiritual.verse_reference, "Psalm 34:18");
  assert.equal(result.spiritual.verse_text.ESV, "Psalm 34:18 text");
  assert.equal(result.spiritual.generated_by, "gemini");
  assert.equal(result.season_style.tone, "compassionate and steady");
  assert.equal(buildSeasonStyle({ seasons: ["doubt", "anxious", "grieving"] }).tone,
    "compassionate, steady, and hopeful");
});

test("affirmation generation has a personalized fallback when no LLM provider responds", async () => {
  const database = createDatabase({
    user: { preferences: { belief_type: "general", issue_description: "a stressful transition" } }
  });
  const result = await generateDailyAffirmations({
    userId: "user-3",
    preference: "general",
    database,
    redis: createRedis(),
    now: new Date("2026-12-07T10:00:00.000Z"),
    callLlm: async () => null,
    getVerseVersions: async () => ({})
  });

  assert.match(result.general.affirmation, /stressful transition/);
  assert.equal(result.general.generated_by, "fallback");
  assert.equal(result.general.verse_reference, null);
});
