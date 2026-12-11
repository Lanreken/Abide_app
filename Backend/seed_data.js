import "dotenv/config";

const backendUrl = process.env.BACKEND_URL || "http://localhost:8000";
const accessToken = process.env.TEST_ACCESS_TOKEN;

const prayers = [
  ["Healing for Mom", "Dear God, please heal my mother who is sick. I'm extremely worried about her health. Give me peace and trust in You. I believe in Your power to heal. Amen.", "urgent"],
  ["Job Interview Tomorrow", "Lord, I have a job interview tomorrow and I'm feeling anxious. Please give me confidence, wisdom, and clarity. Guide my words and help me shine. I trust in Your perfect plan for my career.", "high"],
  ["Strength for Difficult Season", "Father, I'm going through a difficult season right now. Everything feels overwhelming. Please give me strength, endurance, and hope. Remind me that You are with me always.", "normal"],
  ["Thanksgiving for Blessings", "Thank You, God, for all the blessings in my life. For my family, my health, my home, and Your endless love. I am so grateful for Your faithfulness. You are so good to me.", "low"],
  ["Financial Provision", "Lord, I'm struggling financially right now. Bills are piling up and I don't know how I'll make it through. Please provide for my needs and help me trust in Your timing. You are my provider.", "high"]
];

const reflections = [
  ["Grateful for Today", "Today I felt so blessed and grateful. Despite the challenges this week, I can see God's hand in everything. The sunrise this morning reminded me of His mercy that is new every day. I'm learning to trust Him more deeply.", ["grateful", "peaceful", "joyful"]],
  ["Processing a Difficult Conversation", "I had a tough conversation with a friend today and I'm still processing it. I feel hurt but also aware that I need to extend grace. God is teaching me about forgiveness and letting go of offense. It's hard but I'm growing.", ["sad", "confused", "hopeful"]],
  ["Sunday Sermon Impact", "The sermon today was exactly what I needed to hear. The message about God's faithfulness in trials really spoke to me. I realized I've been trying to control everything instead of surrendering. I feel more peaceful now.", ["hopeful", "peaceful", "grateful"]],
  ["Anxiety About the Future", "I've been really anxious about the future lately. So much uncertainty about my job, relationships, and direction. But today I felt God remind me that He holds my future. I don't have to figure it all out right now.", ["anxious", "hopeful", "unsure"]],
  ["Celebrating Small Wins", "Today I'm celebrating the small wins. I finally finished that project I've been working on for weeks. It's not perfect but it's done. I'm learning to be proud of progress, not just perfection. God is teaching me grace for myself.", ["joyful", "grateful", "peaceful"]]
];

const sermons = [
  ["Faith in the Storm", "Pastor John", "Amazing sermon about trusting God when life feels chaotic. Key point: storms don't mean God has abandoned us. He's teaching us to depend on Him. The story of Jesus calming the storm really hit home today.", ["Mark 4:35-41", "Psalm 107:29", "Isaiah 43:2"], ["God is with us in the storm", "Fear is a faith test", "Peace comes from His presence"]],
  ["The Power of Gratitude", "Pastor Sarah", "Powerful message on how gratitude shifts our perspective. Even in hard times, there's always something to be thankful for. Gratitude is a weapon against anxiety and depression.", ["1 Thessalonians 5:18", "Psalm 100:4", "Philippians 4:6"], ["Gratitude changes our perspective", "Thankfulness is a command, not a suggestion", "Start and end each day with thanks"]],
  ["God's Timing vs Our Timing", "Guest Speaker Mike", "Incredible teaching on patience and trusting God's timing. Abraham waited 25 years for Isaac. Joseph waited 13 years in prison. Our waiting is not wasted - God is working even when we can't see it.", ["Ecclesiastes 3:1", "Habakkuk 2:3", "Isaiah 40:31"], ["Delays are not denials", "Character is built in the waiting", "God's timing is always perfect"]]
];

async function request(path, { method = "GET", body, timeout = 30000 } = {}) {
  const response = await fetch(new URL(path, backendUrl), {
    method,
    headers: {
      authorization: `Bearer ${accessToken}`,
      ...(body ? { "content-type": "application/json" } : {})
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeout)
  });
  const text = await response.text();
  if (!response.ok) {
    console.error(`Request ${method} ${path} failed (${response.status}): ${text}`);
    return null;
  }
  return text ? JSON.parse(text) : null;
}

const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function main() {
  if (!accessToken) throw new Error("Set TEST_ACCESS_TOKEN to a valid access token before seeding.");
  const user = await request("/api/auth/me", { timeout: 10000 });
  if (!user) throw new Error("Authentication failed; check TEST_ACCESS_TOKEN.");
  console.info(`Authenticated as: ${user.email} (${user.name || "unnamed"})`);

  for (const [title, content, urgency] of prayers) {
    const result = await request("/api/prayers", {
      method: "POST",
      body: { title, content, themes: [], urgency, reminder_enabled: false }
    });
    if (result) {
      console.info(`Created prayer: ${title}; themes: ${JSON.stringify(result.themes)}; verses: ${JSON.stringify(result.bible_verses)}`);
    }
    await pause(2000);
  }

  for (const [title, content, emotions] of reflections) {
    const result = await request("/api/reflections", {
      method: "POST",
      body: { title, content, emotions, primary_emotion: emotions[0] }
    });
    if (result) {
      console.info(`Created reflection: ${title}; themes: ${JSON.stringify(result.themes)}; verses: ${JSON.stringify(result.bible_verses)}`);
    }
    await pause(2000);
  }

  for (const [title, preacher, notes, bible_references, key_points] of sermons) {
    const result = await request("/api/sermons", {
      method: "POST",
      body: { title, preacher, date: new Date().toISOString(), notes, bible_references, key_points }
    });
    if (result) console.info(`Created sermon: ${title}`);
    await pause(1000);
  }

  await request("/api/affirmations/daily");
  console.info("Seed data complete.");
}

main().catch((error) => {
  console.error("Seed data failed:", error);
  process.exitCode = 1;
});
