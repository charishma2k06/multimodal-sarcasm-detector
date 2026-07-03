# SentiLens AI: Context-Aware Multimodal Sarcasm Detector with Temporal Memory

Submission for the **Google Developers Hackathon** 🚀

A cutting-edge, next-generation AI application running on **Next.js 14**, **Google Gemini 1.5 Pro**, **Firebase Firestore**, and **FFmpeg WebAssembly (WASM)**. SentiLens AI detects sarcasm and communication irony by fusing text inputs, facial/vocal cues from video uploads, and past conversational history context.

---

## 💡 Elevator Pitch
Standard AI sentiment analysis fails when humans use sarcasm because it analyzes single sentences in isolation. **SentiLens AI** solves this problem by evaluating communication across three dimension layers: **linguistic irony**, **vocal/facial cues** (via video logs), and **temporal dialectic history** (retrieved from Firestore memory). The result is an AI that truly understands the hidden intent behind human interactions.

---

## 🎯 The Problem & Challenge
Sarcasm is one of the biggest challenges in NLP (Natural Language Processing). Traditional systems misclassify *"Oh, outstanding! I enjoy dealing with manual installations."* as positive feedback. Sarcasm is fundamentally contextual and multimodal; detecting it requires:
1. **Linguistic Clashes**: Words that contradict standard expressions.
2. **Physical Indicators**: Exaggerated eye rolls, micro-smirks, or facial expressions.
3. **Auditory Cues**: Exaggerated elongation, pitch shifts, or flat vocal tones.
4. **Temporal Context**: Historical comparison to the user's prior statements and moods.

---

## 🛠️ Tech Stack & Architecture

### 1. The Core Technologies
* **AI Orchestration**: **Google Gemini 1.5 Pro** (`@google/generative-ai`) utilizing native Multimodal inputs (video + text) and **Structured JSON Schema enforcement** to guarantee clean, machine-parsable evaluations without fragile text parsing.
* **Long-Term Memory Database**: **Firebase Firestore** (via `firebase-admin` serverless integration) acting as the temporal memory vault. It tracks user histories and acts as context memory.
* **Edge Preprocessing**: **FFmpeg WebAssembly (WASM)**. Instead of uploading heavy gigs of raw videos to the server, users slice exact clips on the client-side inside their browser using WASM. This reduces bandwidth, optimizes performance, and protects privacy.
* **Sleek UI/UX System**: **Material UI v5** with a customized neo-dark premium registry featuring responsive CSS Grids, glassmorphism panels, and animated visual cues.

### 2. Solution Workflow Details

```
       [ User inputs text / Uploads video ]
                        │
                        ▼ Local Browser Slicer
               (FFmpeg WASM Client-Side)
     Extracts optimal clip duration (e.g. 5-10s)
                        │
                        ▼ API Intake Request Send
           [ POST /api/sarcasm-detector ]
                        │
                        ├──────► Fetch Context Dialectic logs
                        │        (Firestore DB Query)
                        ▼
         [ Gemini 1.5 Pro Reasoning Engine ]
         Compares Context + Sliced Video + Text
                        │
                        ▼ Schema Enforced JSON Response
      {"isSarcastic": true, "sarcasmScore": 0.89, ...}
                        │
                        ├──────► Save Log Event to Firestore
                        ▼
      [ Rich interactive dashboard render updates ]
```

---

## ⚡ Key Features

1. **Client-Side WASM Video Clipper**: Interactive UI sliders allow users to select start/end durations and slice high-resolution video streams in real-time inside their browser.
2. **Live Webcam Recording**: Real-time camera & microphone recording directly from the browser viewport, outputting a 10s MP4 file for instant local analysis. Supports automatic fallback to video-only track configuration if no speech audio hardware is found.
3. **Web Audio API Waveform Visualizer**: Decodes raw video array buffers client-side using browser `AudioContext.decodeAudioData` to plotting actual audio amplitude envelopes dynamically over HTML5 `<canvas>` elements.
4. **Speech-to-Text Auto-Transcription**: Auto-transcribes user speech into dialogue queries using browser `SpeechRecognition` events.
5. **Temporal Memory Semantic Search (RAG Mode)**: Enables user logs sorting by topical and lexical correlation, aligning user history in context of current prompt queries.
6. **Contextual Dialogue Memory**: Checks Firestore for the active `userId` and attaches previous turns to the Gemini API payload. This provides the AI with temporal reasoning: *"The user just complained about a system crash; their sudden 'excitement' is highly likely to be sarcastic."*
7. **Structured JSON Output**: Standardized model inputs constraint guarantees evaluations will always return:
   * `sarcasmScore` (confidence gauge 0.0 - 1.0)
   * `isSarcastic` (boolean classification)
   * `confidence` (metric assessment)
   * `cues` (linguistic, visual, and auditory analysis)
   * `rationale` (long-form explanation of context fusion)
8. **Premium Cyberpunk Neo-Dark Dashboard**: Dark-mode interface designed with an intuitive diagnostic readout, interactive gauge counters, visual chip markers, glowing paint bars, and logs showing history context.

---

## 🚀 Speedrun Setup & Build

### 1. Clone & Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the root directory:
```env
# Google AI Studio API Key
GEMINI_API_KEY=your_gemini_api_key_here

# Firebase Admin Service Account Credentials
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=your-service-account-email
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_KEY_HERE\n-----END PRIVATE KEY-----\n"
FIREBASE_DATABASE_URL=https://your-project-id.firebaseio.com
```

### 3. Run Development Server
```bash
npm run dev
```
Open **`http://localhost:3000`** in your browser. *(If port 3000 is occupied, it will automatically launch on 3001).*

### 4. Build Production Bundle
To compile the site and test the build integrity:
```bash
npm run build
npm run start
```

---

## 🏅 Hackathon Judge Criteria Alignment

* **Innovation**: SentiLens AI demonstrates edge compute optimization by integrating client-side video processing (FFmpeg WASM) and serverless database retrieval to fuel complex multimodal generative models.
* **Usability & Aesthetic**: Polished from top-to-bottom with a premium cyberpunk neon themes and interactive elements.
* **Real-World Value**: Scalable for real-time customer behavior analysis, moderation queues, and interactive gaming avatars that need context-aware understanding.
