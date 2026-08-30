"""
Seed Data Script
Creates sample prayers, reflections, sermons for testing
Uses your real access token to authenticate
Location: Backend/seed_data.py
"""

import asyncio
import httpx
import os
from datetime import datetime, timedelta


# ═══ CONFIGURATION ═══
BACKEND_URL = "http://localhost:8000"  # Change if different
ACCESS_TOKEN = "YOUR_ACCESS_TOKEN_HERE"  # Paste your token here

# Or read from environment
# ACCESS_TOKEN = os.getenv("TEST_ACCESS_TOKEN")


# ═══ SAMPLE DATA ═══

SAMPLE_PRAYERS = [
    {
        "title": "Healing for Mom",
        "content": "Dear God, please heal my mother who is sick. I'm extremely worried about her health. Give me peace and trust in You. I believe in Your power to heal. Amen.",
        "urgency": "urgent"
    },
    {
        "title": "Job Interview Tomorrow",
        "content": "Lord, I have a job interview tomorrow and I'm feeling anxious. Please give me confidence, wisdom, and clarity. Guide my words and help me shine. I trust in Your perfect plan for my career.",
        "urgency": "high"
    },
    {
        "title": "Strength for Difficult Season",
        "content": "Father, I'm going through a difficult season right now. Everything feels overwhelming. Please give me strength, endurance, and hope. Remind me that You are with me always.",
        "urgency": "normal"
    },
    {
        "title": "Thanksgiving for Blessings",
        "content": "Thank You, God, for all the blessings in my life. For my family, my health, my home, and Your endless love. I am so grateful for Your faithfulness. You are so good to me.",
        "urgency": "low"
    },
    {
        "title": "Financial Provision",
        "content": "Lord, I'm struggling financially right now. Bills are piling up and I don't know how I'll make it through. Please provide for my needs and help me trust in Your timing. You are my provider.",
        "urgency": "high"
    }
]

SAMPLE_REFLECTIONS = [
    {
        "title": "Grateful for Today",
        "content": "Today I felt so blessed and grateful. Despite the challenges this week, I can see God's hand in everything. The sunrise this morning reminded me of His mercy that is new every day. I'm learning to trust Him more deeply.",
        "emotions": ["grateful", "peaceful", "joyful"]
    },
    {
        "title": "Processing a Difficult Conversation",
        "content": "I had a tough conversation with a friend today and I'm still processing it. I feel hurt but also aware that I need to extend grace. God is teaching me about forgiveness and letting go of offense. It's hard but I'm growing.",
        "emotions": ["sad", "confused", "hopeful"]
    },
    {
        "title": "Sunday Sermon Impact",
        "content": "The sermon today was exactly what I needed to hear. The message about God's faithfulness in trials really spoke to me. I realized I've been trying to control everything instead of surrendering. I feel more peaceful now.",
        "emotions": ["hopeful", "peaceful", "grateful"]
    },
    {
        "title": "Anxiety About the Future",
        "content": "I've been really anxious about the future lately. So much uncertainty about my job, relationships, and direction. But today I felt God remind me that He holds my future. I don't have to figure it all out right now.",
        "emotions": ["anxious", "hopeful", "unsure"]
    },
    {
        "title": "Celebrating Small Wins",
        "content": "Today I'm celebrating the small wins. I finally finished that project I've been working on for weeks. It's not perfect but it's done. I'm learning to be proud of progress, not just perfection. God is teaching me grace for myself.",
        "emotions": ["joyful", "grateful", "peaceful"]
    }
]

SAMPLE_SERMONS = [
    {
        "title": "Faith in the Storm",
        "preacher": "Pastor John",
        "notes": "Amazing sermon about trusting God when life feels chaotic. Key point: storms don't mean God has abandoned us. He's teaching us to depend on Him. The story of Jesus calming the storm really hit home today.",
        "bible_references": ["Mark 4:35-41", "Psalm 107:29", "Isaiah 43:2"],
        "key_points": [
            "God is with us in the storm",
            "Fear is a faith test",
            "Peace comes from His presence"
        ]
    },
    {
        "title": "The Power of Gratitude",
        "preacher": "Pastor Sarah",
        "notes": "Powerful message on how gratitude shifts our perspective. Even in hard times, there's always something to be thankful for. Gratitude is a weapon against anxiety and depression.",
        "bible_references": ["1 Thessalonians 5:18", "Psalm 100:4", "Philippians 4:6"],
        "key_points": [
            "Gratitude changes our brain chemistry",
            "Thankfulness is a command, not a suggestion",
            "Start and end each day with thanks"
        ]
    },
    {
        "title": "God's Timing vs Our Timing",
        "preacher": "Guest Speaker Mike",
        "notes": "Incredible teaching on patience and trusting God's timing. Abraham waited 25 years for Isaac. Joseph waited 13 years in prison. Our waiting is not wasted - God is working even when we can't see it.",
        "bible_references": ["Ecclesiastes 3:1", "Habakkuk 2:3", "Isaiah 40:31"],
        "key_points": [
            "Delays are not denials",
            "Character is built in the waiting",
            "God's timing is always perfect"
        ]
    }
]


# ═══ API FUNCTIONS ═══

async def create_prayer(prayer_data: dict):
    """Create prayer via API"""
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{BACKEND_URL}/api/prayers",
            json={
                "title": prayer_data["title"],
                "content": prayer_data["content"],
                "themes": [],  # AI will detect
                "urgency": prayer_data["urgency"],
                "reminder_enabled": False
            },
            headers={"Authorization": f"Bearer {ACCESS_TOKEN}"},
            timeout=30.0
        )
        
        if response.status_code == 201:
            data = response.json()
            print(f"✅ Created prayer: {prayer_data['title']}")
            print(f"   AI detected themes: {data.get('themes', [])}")
            print(f"   Bible verses: {[v['reference'] for v in data.get('bible_verses', [])]}")
            return data
        else:
            print(f"❌ Failed to create prayer: {response.status_code}")
            print(f"   Error: {response.text}")
            return None


async def create_reflection(reflection_data: dict):
    """Create reflection via API"""
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{BACKEND_URL}/api/reflections",
            json={
                "title": reflection_data["title"],
                "content": reflection_data["content"],
                "emotions": reflection_data["emotions"],
                "primary_emotion": reflection_data["emotions"][0]
            },
            headers={"Authorization": f"Bearer {ACCESS_TOKEN}"},
            timeout=30.0
        )
        
        if response.status_code == 201:
            data = response.json()
            print(f"✅ Created reflection: {reflection_data['title']}")
            print(f"   AI detected themes: {data.get('themes', [])}")
            print(f"   Growth indicators: {data.get('growth_indicators', [])}")
            print(f"   Bible verses: {[v['reference'] for v in data.get('bible_verses', [])]}")
            return data
        else:
            print(f"❌ Failed to create reflection: {response.status_code}")
            print(f"   Error: {response.text}")
            return None


async def create_sermon(sermon_data: dict):
    """Create sermon via API"""
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{BACKEND_URL}/api/sermons",
            json={
                "title": sermon_data["title"],
                "preacher": sermon_data["preacher"],
                "date": datetime.utcnow().isoformat(),
                "notes": sermon_data["notes"],
                "bible_references": sermon_data["bible_references"],
                "key_points": sermon_data["key_points"]
            },
            headers={"Authorization": f"Bearer {ACCESS_TOKEN}"},
            timeout=30.0
        )
        
        if response.status_code == 201:
            data = response.json()
            print(f"✅ Created sermon: {sermon_data['title']}")
            return data
        else:
            print(f"❌ Failed to create sermon: {response.status_code}")
            print(f"   Error: {response.text}")
            return None


async def get_daily_affirmation():
    """Get personalized daily affirmation"""
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{BACKEND_URL}/api/affirmations/daily",
            headers={"Authorization": f"Bearer {ACCESS_TOKEN}"},
            timeout=30.0
        )
        
        if response.status_code == 200:
            data = response.json()
            print(f"\n✨ Today's Affirmation:")
            print(f"   {data.get('text', 'N/A')}")
            if data.get('verse_reference'):
                print(f"   — {data['verse_reference']}")
            return data
        else:
            print(f"❌ Failed to get affirmation: {response.status_code}")
            return None


async def test_auth():
    """Test if access token is valid"""
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{BACKEND_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {ACCESS_TOKEN}"},
            timeout=10.0
        )
        
        if response.status_code == 200:
            user = response.json()
            print(f"✅ Authenticated as: {user.get('email')} ({user.get('name')})")
            return user
        else:
            print(f"❌ Authentication failed: {response.status_code}")
            print(f"   Error: {response.text}")
            print(f"\n💡 Get your access token:")
            print(f"   1. Go to http://localhost:8000/docs")
            print(f"   2. Click 'Authorize' (green button)")
            print(f"   3. Login with Google")
            print(f"   4. Copy the access_token from the response")
            print(f"   5. Paste it in this script at the top")
            return None


# ═══ MAIN FUNCTION ═══

async def seed_all_data():
    """Create all sample data"""
    
    print("=" * 60)
    print("🌱 SANCTUARY SEED DATA SCRIPT")
    print("=" * 60)
    print()
    
    # Test authentication
    user = await test_auth()
    if not user:
        return
    
    print()
    print("-" * 60)
    print("📿 Creating Prayers...")
    print("-" * 60)
    
    for prayer in SAMPLE_PRAYERS:
        await create_prayer(prayer)
        await asyncio.sleep(2)  # Wait for AI analysis
        print()
    
    print()
    print("-" * 60)
    print("📖 Creating Reflections...")
    print("-" * 60)
    
    for reflection in SAMPLE_REFLECTIONS:
        await create_reflection(reflection)
        await asyncio.sleep(2)
        print()
    
    print()
    print("-" * 60)
    print("🎤 Creating Sermons...")
    print("-" * 60)
    
    for sermon in SAMPLE_SERMONS:
        await create_sermon(sermon)
        await asyncio.sleep(1)
        print()
    
    print()
    print("-" * 60)
    print("✨ Getting Daily Affirmation...")
    print("-" * 60)
    
    await get_daily_affirmation()
    
    print()
    print("=" * 60)
    print("✅ SEED DATA COMPLETE!")
    print("=" * 60)
    print()
    print("📊 Summary:")
    print(f"   • {len(SAMPLE_PRAYERS)} prayers created")
    print(f"   • {len(SAMPLE_REFLECTIONS)} reflections created")
    print(f"   • {len(SAMPLE_SERMONS)} sermons created")
    print(f"   • AI analyzed all content")
    print(f"   • Bible verses suggested automatically")
    print()
    print("🎉 You can now test the app with real data!")
    print()


if __name__ == "__main__":
    asyncio.run(seed_all_data())