# 📖 KahaniBox

**Call someone at home today. Keep the story they tell you, in their language and yours.**

Built for the **Sarvam AI Year-End Hackathon (Dec 25–30, 2026)** — **Track: Call Family More**.

🔗 **Live App:** https://kahanibox.vercel.app  
🎥 **Demo Video:** [Watch on YouTube](YOUR_YOUTUBE_LINK_HERE)

---

## 💡 The Problem

Most of us mean to save our parents' and grandparents' stories — childhood festivals, first jobs, secret family recipes, and life lessons — before they fade. Yet almost nobody actually does:

* **No one pauses a phone call** to type in Hindi or regional scripts in a Notes app.
* **Voice recorders and WhatsApp** leave behind unnamed files (`Audio_042.m4a`) buried under daily chats that rarely get replayed.
* **The Indian generational language gap:** Elders speak most naturally in regional languages, while younger siblings, cousins, or future generations often read English far more comfortably.
* **Existing memory platforms** (StoryWorth, Remento) are English-first, email-heavy, and built for Western audiences at $69–$99/year.

---

## ✨ Why KahaniBox (vs. Notes or Voice Memos)?

| Feature | Paper / Notes | Voice Recorder / WhatsApp | **KahaniBox** |
| :--- | :---: | :---: | :---: |
| Works mid-call with zero typing | ❌ | ✅ | ✅ |
| Zero tech barrier for elders | ✅ | ❌ | ✅ |
| Guided family conversation prompts | ❌ | ❌ | ✅ |
| Native script + English side-by-side (10 Indian languages) | ❌ | ❌ | ✅ |
| Preserves raw transcript (*Their exact words*) | ❌ | ❌ | ✅ |
| Organized Memory Book + downloadable MP3 narration | ❌ | ❌ | ✅ |

---

## 🚀 Key Features

* **Guided Conversation Starters:** Prompts like *favourite childhood festival*, *first job*, *secret family recipe*, and *one life lesson* turn an ordinary check-in call into a lasting memory.
* **3 Frictionless Input Modes:** Put someone on speakerphone and **Record voice** live, **Upload audio** from an existing voice note, or **Type or paste** a memory afterwards.
* **Bilingual Keepsake Cards:** Switch seamlessly between **Native Script**, **English**, and **Side by side** across **10 Indian languages**.
* **Authenticity Preserved:** An expandable **Their exact words** drawer keeps the original spoken transcript intact alongside the formatted story.
* **Listen, Copy & Keep Forever:** Built-in audio player with one-click **Download audio (.mp3)** and **Copy story** so memories can be replayed or shared with family.

---

## ⚙️ Sarvam AI 4-Model Pipeline

KahaniBox chains four Sarvam AI models end-to-end inside a unified Next.js API pipeline, displaying live progress at every stage:

```text
[ Voice / Audio / Text ]
          │
          ▼
   1. Saaras v4           ──► Speech-to-Text transcription (raw spoken memory)
          │
          ▼
   2. Sarvam 105B         ──► Story crafting, title generation & formatting
          │
          ▼
   3. Mayura              ──► Natural English translation for side-by-side reading
          │
          ▼
   4. Bulbul v4 Flash     ──► Warm, playable & downloadable MP3 narration
```

| Model | Role in KahaniBox |
| :--- | :--- |
| **Saaras v4** | Transcribes recorded speakerphone calls or uploaded regional-language audio clips. |
| **Sarvam 105B** | Crafts a warm, titled keepsake story from spoken input while preserving the speaker's tone. |
| **Mayura** | Translates the regional story into natural English for multi-generational reading. |
| **Bulbul v4 Flash** | Generates natural audio narration that plays in-browser and exports as `.mp3`. |

---

## 🛠️ Engineering Highlights

* **Defensive JSON Parsing for `Sarvam 105B`:** Short spoken memories and Romanized Hinglish inputs can occasionally cause non-strict JSON wrappers or schema mirroring. Added a defensive parsing and normalization layer in the backend route so every story renders cleanly with a safe fallback.
* **Zero-Friction, Elder-Friendly UX:** Kept the surface intentionally calm and account-free so capturing a story takes under a minute — the person speaking never has to install or touch the app.

---

## 🧰 Tech Stack

* **Framework:** Next.js (App Router), TypeScript
* **Styling:** Tailwind CSS
* **AI Models:** Sarvam AI (`Saaras v4`, `Sarvam 105B`, `Mayura`, `Bulbul v4 Flash`)
* **Deployment & Analytics:** Vercel & Vercel Web Analytics

---

## 💻 Run Locally

```bash
# 1. Clone the repository
git clone [https://github.com/Anurag-26112007/kahanibox.git](https://github.com/Anurag-26112007/kahanibox.git)
cd kahanibox

# 2. Install dependencies
npm install

# 3. Configure environment variables
# Create a .env.local file in the project root:
SARVAM_API_KEY=your_sarvam_api_key_here

# 4. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🗺️ What's Next

* **Optional Family PIN Lock:** Protect personal family stories on shared household devices.
* **Spoken Confirmation in Native Language:** Play a brief, warm voice confirmation in the elder's own language right after saving a story.
* **Shareable Family Keepsake Cards:** Export formatted bilingual image/PDF cards to share directly in family WhatsApp groups.

---

## 👤 Built By

**Anurag Saini** — B.Tech CSE, University of Lucknow  
[GitHub](https://github.com/Anurag-26112007) • [Live App](https://kahanibox.vercel.app)
