# Abide App — Product Requirements Document (PRD)

## 1. Executive Summary

Abide is a faith-centered emotional wellness companion designed to help users reflect, pray, and express their spiritual journey through modern mobile experiences. The app combines secure journaling, sermon management, prayer tracking, Bible-aware text editing, and AI-powered emotional analysis. It is built to support daily habits, increase self-awareness, and create personalized spiritual encouragement.

The product vision is to provide a beautiful, supportive, and intelligent experience for Christians and spiritual seekers who want a private space to record reflections, prayers, notes, sermons, and devotionals while receiving insight from Scripture and AI-driven sentiment analysis.

The PRD below is designed to feed product design tools like Figma via AI. It defines the app experience, core workflows, API surface, AI/ML automation, notification system, Bible parsing, and the architecture needed to deliver a complete product.

---

## 2. Goals and Objectives

### 2.1 Product Goals

- Create a secure and intuitive mobile app for personal reflection, prayer, and sermon note-taking.
- Provide AI-powered analysis that helps users understand emotions, themes, and scripture relevance.
- Enable Bible-aware text editing with scripture reference detection, lookup, and verse insertion.
- Support offline usage and local-first workflows for journaling and reflection.
- Deliver a clean, editable Figma-ready visual system with adaptable color schemes and layout flexibility.

### 2.2 Business Objectives

- Increase daily active usage through habit-forming reminders and notifications.
- Encourage longer retention by providing personalized insights from texts and Scripture.
- Offer differentiated value from competitors through AI-assisted spiritual reflection.
- Build a foundation for future premium features like advanced sermon analytics or multi-channel insights.

### 2.3 Success Metrics

- Daily active users (DAU)
- Weekly retention rate
- Number of entries created per user per week
- Engagement with AI insights and verse suggestions
- Notification open rates and reminder action completion
- User feedback scores for emotional support and spiritual relevance

---

## 3. Audience and User Personas

### 3.1 Primary Persona: Faithful Reflector

- Age: 25–45
- Uses daily prayer and journaling practices
- Wants scripture integration with personal notes
- Values emotional insight and encouragement
- Prefers a polished mobile interface with minimal friction

### 3.2 Secondary Persona: Church Leader / Sermon Planner

- Uses sermons as part of personal or group study
- Stores sermon notes and themes
- Wants a searchable library of sermons and analysis
- Needs reflections to connect with teaching themes

### 3.3 Tertiary Persona: New Spiritual Seeker

- Interested in faith-based emotional wellness
- Uses Bible verses for guidance
- Appreciates AI help to identify themes and mood
- Wants notifications for consistency without judgment

---

## 4. Product Scope and Features

### 4.1 Authentication and Account Management

- Email/password signup and login
- Social login support in the future (Google, Apple)
- Secure token storage using encrypted local storage
- Session persistence across app launches
- Logout and account reset behavior

### 4.2 Home Dashboard

The Home dashboard is the primary landing screen after login. It includes:

- Daily reflection prompt or encouragement message
- Quick access buttons for Create Reflection, Create Prayer, Log Sermon
- A daily affirmation card with:
  - switchable affirmation versions (spiritual vs general)
  - verse reference
  - a direct action to read the full Bible chapter for the verse
- A "Your Journey" navigation panel that links directly to Reflections, Prayers, and Answered Lists
- Recent entries summary for reflections, prayers, and sermons
- Daily verse or devotional suggestion
- AI insight card showing a summary of recent mood and themes

### 4.3 Reflection Journal

- Create, edit, and view private reflection entries
- Optional Bible references are highlighted and tappable
- Entry categories/tags such as gratitude, struggle, praise
- AI analysis on saved entries that returns sentiment, theme, and recommended verses
- Search and filter by date, tag, or mood

### 4.4 Prayer Tracker

- Create prayer requests with title, description, and status
- Mark prayer requests as active, answered, or archived
- Allow private notes and prompts
- AI insight on prayer tone and mood
- Option to schedule reminders for prayer follow-ups

### 4.5 Sermon Library

- Store sermon notes or sermon writing projects
- Add metadata: sermon title, speaker, date, location, theme, series, and inferred season
- Automatically capture sermon date and time from the device clock so users do not type it manually
- Infer the current seasonal label from the phone's date/time and store it with the sermon entry
- AI theme extraction and topic mapping
- Search sermon library by verse, theme, or speaker
- Ability to attach reflection notes or prayer items to sermon entries

### 4.6 Bible-Aware Text Editor

The Bible-aware editor is a unique core feature:

- Detect Bible references automatically as text is entered
- Highlight and underline detected references in editor mode
- Provide a modal lookup for verse previews
- Allow users to insert verse text into the journal or sermon note
- Support live spell-check and grammar hints while typing prayer, reflection, and sermon content
- Use a backend text-quality service that can leverage a Java-backed LanguageTool engine for accurate spelling, grammar, and style checks
- Support multiple Bible versions if available
- Normalize book names to canonical scripture names (e.g., "Jn" -> "John")

### 4.7 AI Text Analysis

- Sentiment analysis on journal entries, prayers, and sermons
- Theme extraction to identify keywords and topic clusters
- Negation handling to correctly interpret statements like "I am not happy"
- Intensity scoring for emotional weight and urgency
- Auto-generated daily affirmations or scripture suggestions
- Verse recommendations based on the entry sentiment and themes
- Live text quality checks for spelling and grammar as the user types in prayer, reflection, and sermon editors
- Text quality checks are exposed through `/api/text/check` so the frontend can underline issues and offer suggestions in real time

### 4.8 Notifications and Automation

Notifications are used to keep users engaged without being intrusive.

- Daily reminders to journal or pray
- Check-in prompts (e.g., "How are you feeling today?")
- Prayer follow-up notifications for active requests
- Sermon preparation reminders
- Delivered via local push notifications and optionally in-app notification feed

### 4.9 Settings and Personalization

- Theme selection (light, dark, custom colors)
- Notification schedules and reminder frequency
- Default Bible version selection
- Life season selection and personalization
- Privacy settings and local storage controls
- Data export or backup options (future)

### 4.9.1 Life Seasons and Multi-Season Profiles

- Allow users to select more than one season or stage that applies to them.
- Each season is a label that represents a spiritual or emotional state, such as:
  - New Believer
  - Growing in Faith
  - Mature Believer
  - Difficult Season
  - Exploring Faith
- Users can mark multiple seasons simultaneously, reflecting nuanced experience.
- The app combines multiple selected seasons to create personalized affirmations and guidance.
- Season selections influence the tone, scripture recommendations, and suggested actions.

Example:
- A user can be both `Mature Believer` and `Difficult Season`.
- Affirmations should acknowledge spiritual maturity while validating struggle.
- The app can use blended messaging such as "Though your faith is strong, this season feels heavy; God is with you in both growth and challenge."

### 4.10 Offline and Local-First Behavior

- Data should be stored locally and synchronized when online
- Local caching of AI analysis results, verse lookup, and content
- Manage offline mode gracefully with queued actions
- Provide a fallback for verse preview if remote lookup is unavailable

---

## 5. Product Workflows and Screens

### 5.1 Login / Onboarding Workflow

- App opens to a splash screen, then navigates to login or onboarding
- New users are shown a quick onboarding carousel:
  - Purpose of daily reflection
  - How AI helps analyze mood and scripture
  - How the Bible-aware editor works
- Onboarding should appear only first launch or until user completes setup

### 5.2 Home Screen Workflow

- Home shows the current date, greeting, and focus card
- Quick actions for new reflection, prayer, sermon, and verse
- A prominent AI insight panel summarizing mood and themes
- A daily affirmation panel with version toggle and full-chapter access for the referenced verse
- A "Your Journey" panel that navigates to:
  - Reflections
  - Prayers
  - Answered prayers / answered list
- Feed of recent entries and notifications

### 5.3 Create Reflection

- Entry screen with title, body, mood tag, and reference preview
- As user types, Bible references are detected and highlighted
- Save button triggers AI analysis, stores entry, and possibly suggests verses
- After save, user returns to reflection list or home

### 5.4 Prayer Request Workflow

- Form includes title, request description, category, and follow-up schedule
- Save triggers AI analysis of emotional tone and urgency
- Prayer list shows status chips and due dates
- Tap prayer to update status or add follow-up notes

### 5.5 Sermon Management Workflow

- Sermon creation view includes metadata and note body
- AI extracts themes and suggests related scriptures or reflections
- Smart sermon editor highlights Bible references and opens a preview modal on click
- The preview modal allows version switching and a "Read full chapter" action
- View list shows sermon title, speaker, and theme tags
- Detail view includes linked reflections and prayer notes

### 5.6 Verse Lookup and Bible Reference Workflow

- When a reference is tapped, show a modal with verse preview
- Provide buttons to insert verse into current entry or copy to clipboard
- Allow switching between Bible versions if multiple versions are supported
- If an unsupported reference exists, show a helpful error or reparse

### 5.7 AI Insight Workflow

- After text analysis, show cards with:
  - Mood summary (e.g., hopeful, anxious, grateful)
  - Theme clusters (e.g., faith, forgiveness, restoration)
  - Suggested verses and affirmations
- Allow user to dismiss insights or save them as reminders

### 5.8 Notification Management Workflow

- Settings screen allows toggling reminders
- Daily reminder times are configurable
- Push notifications open the app to a specific create or review screen
- In-app notification center stores recent messages and actions

---

## 6. Architecture Overview

### 6.1 Frontend Architecture

- Framework: Expo / React Native
- Platform support: iOS, Android, web (Expo Web)
- Navigation: React Navigation
- State management: Zustand for lightweight global store
- Network: Axios for API calls
- Local storage: expo-secure-store, AsyncStorage (if needed)
- Styling: Tailwind or utility-first styling with `nativewind`
- Components:
  - Layout components: `SafeAreaProvider`, `ThemeProvider`, `ToastProvider`
  - Screens: Home, Login, Onboarding, Reflection, Prayer, Sermon, Profile
  - Modals: BibleVerseModal, TextAnalysisModal, NotificationPanel

### 6.2 Backend Architecture

- Framework: FastAPI (Python)
- Data store: MongoDB as the document database
- Cache/store: Redis for tokens, session data, small caches
- API structure:
  - `/api/auth` for login/signup
  - `/api/reflections` for reflection CRUD
  - `/api/prayers` for prayer requests
  - `/api/sermons` for sermon content
  - `/api/bible` for scripture lookup / proxy
  - `/api/text` for editor analysis, grammar/spelling checks, and reference extraction
  - `/api/notifications` for scheduling and delivery
- Security: JWT authentication, CSRF protection for web, rate limiting
- Deployment: Docker containers, optional Kubernetes or Docker Compose

### 6.3 AI/ML Microservice Architecture

- Framework: FastAPI for AI service API
- Purpose: text analysis, mood detection, verse suggestions, spelling/grammar quality checks
- Input: raw text entries, desired tasks, configuration params
- Output: JSON payload with sentiment, themes, bible references, intensity scores, affirmations, and text issues
- Components:
  - `emotion_detector.py`
  - `text_analyzer.py`
  - `theme_extractor.py`
  - `verse_suggester.py`
  - `negation_handler.py`
  - `text_check_service.py`
  - `bible_api_service.py`
- External APIs: Bible API or internal scripture store for verse text
- Caching: intelligent cache to reduce repeated analysis of same text
- Background jobs: optional asynchronous queue for longer analysis tasks
- Text checking uses `language_tool_python` when available, with an optional locally bundled Java runtime for high-quality grammar and spelling diagnostics

### 6.4 Data Flow and Integration

- Frontend sends request to Backend API
- Backend persists entries and forwards text to AI service when analysis is needed
- AI service returns analysis results to backend
- Backend stores analysis metadata alongside the original entry
- Frontend fetches combined entry + analysis from backend
- Notification schedules are stored in backend and can be triggered locally or on a server

---

## 7. API Reference

### 7.1 Authentication

#### `POST /api/auth/login`

- Request:
  - `email`
  - `password`
- Response:
  - `access_token`
  - `refresh_token`
  - `user`

#### `POST /api/auth/signup`
- Request:
  - `email`
  - `password`
  - `name`
- Response: same as login

#### `POST /api/auth/refresh`
- Request: refresh token
- Response: new tokens

#### `POST /api/auth/logout`
- Request: none
- Response: success

### 7.2 Reflections

#### `GET /api/reflections`
- Retrieves a list of reflection entries
- Query params: page, limit, tag, dateFrom, dateTo

#### `POST /api/reflections`
- Request:
  - `title`
  - `body`
  - `tags`
  - `mood`
  - `references`
- Response includes stored entry and analysis summary

#### `PUT /api/reflections/{id}`
- Request: updated entry fields
- Response: updated entry

#### `DELETE /api/reflections/{id}`
- Response: deletion confirmation

#### `GET /api/reflections/{id}`
- Response: detailed reflection with AI analysis

### 7.3 Prayers

#### `GET /api/prayers`
- Returns prayer requests and statuses

#### `POST /api/prayers`
- Request payload:
  - `title`
  - `body`
  - `status`
  - `followUpDate`
- Response: prayer record with mood analysis

#### `PUT /api/prayers/{id}`
- Update status or notes

#### `DELETE /api/prayers/{id}`
- Remove prayer request

### 7.4 Sermons

#### `GET /api/sermons`
- Returns sermon list and metadata

#### `POST /api/sermons`
- Request:
  - `title`
  - `notes`
  - `speaker`
  - `date` (automatically captured from the device clock)
  - `season` (inferred from current date)
  - `theme_signature`
  - `verse_references`
- Response: sermon record with analysis

#### `PUT /api/sermons/{id}`
- Update sermon details

#### `GET /api/sermons/{id}`
- Returns full sermon details including AI themes

### 7.5 Bible and Reference Services

#### `GET /api/bible/verse?reference={book} {chapter}:{verse}&version={version}`
- Response:
  - `reference`
  - `text`
  - `book`
  - `chapter`
  - `verse`
  - `version`

#### `POST /api/text/references`
- Input:
  - `text`
- Output: list of detected references, normalized text, range, and book ID

### 7.6 Text Analysis

#### `POST /api/text/check`
- Input:
  - `text`
  - `include_phrases`
  - `include_intents`
- Output:
  - `issues`
  - `spelling_issue_count`
  - `grammar_issue_count`
  - `phrases`
  - `intents`
  - `warnings`

### 7.7 Notifications

#### `POST /api/notifications/schedule`
- Request:
  - `type`
  - `title`
  - `body`
  - `time`
  - `repeat`
- Response: schedule record

#### `GET /api/notifications`
- Returns scheduled reminders and notification history

#### `POST /api/notifications/trigger`
- Fires a notification immediately for testing

---

## 8. AI and Automation

### 8.1 AI Use Cases

- **Sentiment classification**: Measures whether text is positive, negative, or neutral.
- **Theme extraction**: Pulls out central topics such as hope, forgiveness, faith, doubt, gratitude.
- **Bible verse recommendation**: Suggests scripture based on mood and themes.
- **Affirmation generation**: Creates a short encouragement statement from entry tone.
- **Intensity scoring**: Flags urgent or emotionally heavy entries.
- **Negation detection**: Understands phrases like "I am not weak" to avoid wrong sentiment reversal.
- **Live text quality checks**: Identifies spelling and grammar issues while typing for prayers, reflections, and sermons.
- **LanguageTool-powered grammar assistance**: Provides stronger grammar and style diagnostics when the backend AI service has the Java/LanguageTool engine available.
- **Live text quality checks**: Identifies spelling and grammar issues while typing for prayers, reflections, and sermons, including Bible reference-aware text.

### 8.2 AI Service Workflow

1. User saves a reflection/prayer/sermon.
2. Backend sends text to AI microservice.
3. AI microservice returns analysis metadata.
4. Backend stores analysis with the entry.
5. Frontend renders insight cards and suggestions.

### 8.3 Bible Parsing and Normalization

- Recognize common book abbreviations and variants:
  - `Jn`, `John`, `1st John`, `1 Jn`, `1John`
- Normalize references to canonical forms.
- Detect ranges like `John 3:16-18` and multiple verses like `Psalm 23; John 14:6`.
- Support malformed but human-friendly references like `Matt 5:3-12`.
- Return structured objects for each reference:
  - `book`
  - `chapter`
  - `verseStart`
  - `verseEnd`
  - `originalText`

### 8.4 Text Analyzer Details

- **Reference scanner**: Finds scripture references and normalizes them.
- **Sentiment engine**: Uses lexical analysis and weights for emotional words.
- **Negation handler**: Detects negated phrases and modifies expected sentiment.
- **Theme extractor**: Groups words into concept clusters.
- **Intensity scorer**: Calculates how strongly the text expresses a theme.

### 8.5 Automation and Background Processing

- Process AI analysis asynchronously with background jobs.
- Cache verse lookup results in Redis or local store.
- Queue large text analysis tasks to avoid blocking saves.
- Trigger notification reminders from backend schedule engine.
- Send daily summary push notifications with quick entry shortcuts.

---

## 9. Notifications, Reminders, and Engagement

### 9.1 Notification Types

- **Daily check-in**: Prompt user to reflect or pray.
- **Prayer follow-up**: Remind user about a saved prayer request.
- **Sermon preparation**: Nudge user to revisit sermon notes.
- **Insight summary**: Share weekly emotional insights.

### 9.2 Notification Behavior

- Use local push notifications when possible.
- On open, direct users to the relevant screen.
- Provide action buttons to create a reflection or mark a prayer as answered.
- Allow users to disable reminders in settings.

### 9.3 In-App Notification Feed

- Display recent messages and tasks in a feed.
- Mark notifications as read when opened.
- Store notification history for the current week.

### 9.4 Automation Logic

- Schedule recurring reminders at user-chosen times.
- If a prayer request is marked as answered, send a celebration nudge.
- If a user hasn’t created an entry in several days, send a gentle check-in.
- Deliver scripture prompts for moods detected in recent journal entries.

---

## 10. Design and Figma Guidance

### 10.1 Design Principles

- Clean, calm, and spiritually friendly interface
- Soft neutrals and accent colors for encouragement
- Clear typography and accessible spacing
- Minimal distractions with focus on writing and reflection
- Responsive layout for mobile and web adaptation

### 10.2 Core Pages

- **Splash / Onboarding**: Welcoming introduction and value propositions
- **Login / Signup**: Simple auth with social login placeholders
- **Home Dashboard**: Quick cards, prompts, and recent activity
- **Reflection Composer**: Large text editor with reference highlighting
- **Prayer Board**: Request list and detail screens
- **Sermon Library**: Sermon list and note editor
- **Verse Modal**: Scripture preview with insert button
- **Profile / Settings**: Theme controls and notification toggles

### 10.3 Component Library

- Buttons: primary, secondary, ghost, icon buttons
- Cards: insight cards, entry preview cards, reminder cards
- Forms: inputs, text areas, dropdown selectors, chips
- Badges: mood tags, status chips, scripture tags
- Modal: centered verse modal, sheet-style action modals
- Visual tokens:
  - Brand color
  - Accent color
  - Background surface
  - Divider
  - Text primary/secondary

### 10.4 Editable Design System

Provide tokens and variables for:

- Color palette (primary, secondary, surface, background, text)
- Typography scale (heading, body, caption)
- Shape system (radius, elevation)
- Spacing scale for layout
- Grid system for margins and cards

### 10.5 Figma AI Design Instructions

When feeding an AI design tool, describe:

- The app is a faith-based wellness journal with a soft, safe aesthetic.
- Use a card-driven dashboard with large call-to-action buttons.
- Build a text editor screen that highlights Bible references inline.
- Include a bottom navigation bar for Home, Reflections, Prayers, Sermons, Profile.
- Keep the layout visually calm with whitespace and subtle accent lines.
- Provide a theme system with at least light mode and dark mode.

---

## 11. Data Models

### 11.1 User

- `id`
- `name`
- `email`
- `created_at`
- `last_login_at`
- `theme`
- `preferences`
- `seasons`
- `onboarded`

### 11.2 Reflection

- `id`
- `user_id`
- `title`
- `body`
- `tags`
- `mood`
- `references`
- `analysis`
- `created_at`
- `updated_at`

### 11.3 Prayer

- `id`
- `user_id`
- `title`
- `body`
- `status`
- `follow_up_date`
- `analysis`
- `created_at`
- `updated_at`

### 11.4 Sermon

- `id`
- `user_id`
- `title`
- `speaker`
- `series`
- `date`
- `body`
- `theme_signature`
- `verse_references`
- `analysis`
- `created_at`
- `updated_at`

### 11.5 Analysis Metadata

- `sentiment`
- `mood`
- `themes`
- `intensity`
- `verseSuggestions`
- `affirmations`
- `referenceEntities`

### 11.6 Notification Schedule

- `id`
- `user_id`
- `type`
- `title`
- `body`
- `time`
- `repeat`
- `status`
- `created_at`

---

## 12. Security and Privacy

- Store auth tokens securely using SecureStore
- Ensure all API communication over HTTPS
- Protect sensitive content with privacy-first design
- Allow users to clear local data or log out fully
- Limit analytics to anonymized usage metrics only

---

## 13. Deployment and Environments

### 13.1 Local Development

- `Backend/` runs as the Node.js API on port `8000`
- `ai-ml-service/` contains the Node.js AI API on port `8001` and Python NLP sidecar on port `8002`
- The AI API waits for the Python NLP sidecar health handshake before listening, then starts its Backend handshake
- The Backend checks AI `/health/ready`, which reports NLP readiness without creating a circular dependency; peer checks log only state changes
- The Python NLP sidecar is called by the AI API for NLP work; Uvicorn access logs are disabled to avoid printing routine health requests
- Run the Python sidecar locally with `uvicorn nlp_sidecar:app --host 0.0.0.0 --port 8002 --no-access-log`
- Start the Python sidecar first, then the AI Node API; wait for the NLP handshake and AI API listening message before starting the Backend
- `docker compose up --build` starts the backend, AI API, Python NLP sidecar, MongoDB, and Redis
- `Frontend/` runs via Expo for web, iOS, Android
- Local API URLs configured in frontend environment

### 13.2 Staging / Production

- Deploy backend and AI services to cloud containers
- Use managed database and Redis cache
- Configure Expo build and release channels for mobile
- Verify notifications with production push providers when ready

### 13.3 Testing Strategy

- Manual QA in Expo web and Android emulator
- End-to-end smoke tests for core flows
- Backend API contract tests with sample requests
- AI output validation for sample texts

---

## 14. Open Questions and Future Expansion

- Will the app support multi-version Bible texts and downloads?
- Should we add voice journaling or audio prayer capture?
- Do we want a premium tier for advanced insights?
- How will analytics and progress tracking evolve?
- Should we support community sharing or group prayer chains?

---

## 15. Appendix

### 15.1 Example API JSON Payloads

#### Reflection Save Example

```json
{
  "title": "Morning gratitude",
  "body": "Today I read John 3:16 and felt peace.",
  "tags": ["gratitude", "peace"],
  "mood": "hopeful",
  "references": [
    {"book": "John", "chapter": 3, "verseStart": 16, "verseEnd": 16}
  ]
}
```

#### AI Analysis Response Example

```json
{
  "sentiment": "positive",
  "mood": "hopeful",
  "themes": ["faith", "gratitude"],
  "intensity": 0.72,
  "verseSuggestions": ["Philippians 4:6-7", "Psalm 23:1"],
  "affirmations": ["You are held in peace even when life feels uncertain."]
}
```

### 15.2 Design Tokens

- Primary: `#385E9D`
- Accent: `#7BA7E5`
- Surface: `#FFFFFF`
- Background: `#F6F7FB`
- Text Primary: `#1F2937`
- Text Secondary: `#6B7280`
- Success: `#4CAF50`
- Warning: `#F59E0B`
- Danger: `#EF4444`

### 15.3 Recommended Figma Sections

- **Brand & Visual Style**
- **Icons & Button states**
- **Navigation and tab bar**
- **Card layouts and writing screens**
- **Insight and analysis components**
- **Bible modal and reference interactions**
- **Notification settings and reminder flows**

---

## 16. Final Notes

- Store auth tokens securely using SecureStore
- Ensure all API communication over HTTPS
- Protect sensitive content with privacy-first design
- Allow users to clear local data or log out fully
- Limit analytics to anonymized usage metrics only

This PRD is designed to be both actionable and descriptive for designers, developers, and AI-driven design tools. It is intentionally broad enough to allow flexibility in visual interpretation while detailed enough to preserve the core product behavior.

Use this document as a foundation for building the Abide experience, and iterate on the design using the guided workflows and architectural principles described above.
