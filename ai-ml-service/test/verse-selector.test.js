import assert from "node:assert/strict";
import { test } from "node:test";
import { selectVerses } from "../src/services/verse-selector.js";

function createRedis(initialHistory = []) {
  const history = new Set(initialHistory);
  const values = new Map();
  return {
    history,
    values,
    async sMembers() {
      return [...history];
    },
    async sAdd(_key, references) {
      for (const reference of references) history.add(reference);
    },
    async expire() {},
    async get(key) {
      return values.get(key) || null;
    },
    async incr(key) {
      const next = Number(values.get(key) || 0) + 1;
      values.set(key, String(next));
      return next;
    }
  };
}

test("verse selection ranks relevant themes and avoids recently shown references", async () => {
  const redis = createRedis(["Psalm 147:3"]);
  const result = await selectVerses({
    themes: ["healing"],
    emotions: ["anxious"],
    userId: "user-1",
    llmReferences: ["Psalm 147:3", "James 5:15"],
    redis,
    getVerseVersions: async (reference) => ({ ESV: `${reference} text` })
  });

  assert.equal(result.length, 3);
  assert.ok(result.some((verse) => verse.reference === "James 5:15"));
  assert.equal(result.find((verse) => verse.reference === "James 5:15").source, "llm");
  assert.ok(result.every((verse) => verse.reference !== "Psalm 147:3"));
  assert.ok(result.every((verse) => verse.versions.ESV));
  assert.ok(result.every((verse) => verse.relevance_score > 0));
  assert.ok(result.every((verse) => redis.history.has(verse.reference)));
});

test("verse selection rotates by popularity when all candidates are in history", async () => {
  const redis = createRedis([
    "Psalm 147:3",
    "James 5:15",
    "Jeremiah 17:14",
    "Psalm 23:1",
    "John 14:27",
    "Romans 8:28"
  ]);
  redis.values.set("verse_popularity:James 5:15", "20");

  const result = await selectVerses({
    themes: ["healing"],
    userId: "user-2",
    redis,
    getVerseVersions: async (reference) => ({ KJV: reference })
  });

  assert.equal(result.length, 3);
  assert.ok(result.every((verse) => verse.versions.KJV));
});
