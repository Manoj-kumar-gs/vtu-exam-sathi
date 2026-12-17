# VTU ExamPrep AI (VTU Exam Sarthi)

**1st Year PYQ Frequency Analyzer & Syllabus-Grounded RAG** — A full-stack Next.js 16 platform that turns official VTU 2025 Scheme syllabus and previous-year question (PYQ) PDFs into searchable 5-module study hubs, repeat-frequency insights, lab viva guides, mapped video lectures, and cached exam answers.

**Live App:** https://vtu-exam-sathee.vercel.app  
**Repository:** https://github.com/Manoj-kumar-gs/vtu-exam-sathi

---

## Key Features

- **Structured PDF Ingestion Pipeline:** Admin upload workflow converting official syllabus PDFs and PYQ papers into typed MongoDB documents via Google GenAI multimodal extraction and Zod v4 JSON Schema validation.
- **Semantic PYQ Deduplication & Search:** Vectorizes extracted questions with `gemini-embedding-001` (768-d truncated + manual L2 normalization) and groups repeats across exam sessions using MongoDB Atlas `$vectorSearch` (cosine similarity, `0.92` threshold).
- **Syllabus-Grounded RAG Answer Generation:** Generates mark-weightage-aware exam answers grounded in the subject syllabus and caches them per recorded mark inside MongoDB (`Map<string, string>`).
- **Student Explorer UI:** Subject selector with 5-module syllabus breakdown, filterable PYQ bank (module, exam session, repeated-only toggle, semantic search), Lab & Viva experiments, and curated video resources.
- **Resilient Frontend State:** `PyqBank` cancels stale in-flight fetches with `AbortController`, checks HTTP status codes explicitly, and displays an inline error banner with retry controls.

---

## Architecture

```mermaid
flowchart TD
    subgraph Client ["Next.js 16 Client (React 19 + Tailwind CSS v4)"]
        UI["Subject Explorer, Syllabus, Lab/Viva & Videos"]
        PYQ["PyqBank (AbortController + Error/Retry UI)"]
        ANS["Question Answer Page (Recorded Marks Only)"]
        MOD["Admin Upload Modal (Syllabus & PYQ PDFs)"]
    end

    subgraph API ["Next.js App Router API Routes"]
        UP_SYL["/api/upload/syllabus"]
        UP_PYQ["/api/upload/pyq (Idempotent + 409 Guard)"]
        VS["/api/vector_search"]
        GEN["/api/questions/[id]/answer"]
    end

    subgraph AI ["Google GenAI SDK (@google/genai)"]
        EXT["Multimodal PDF Extraction + Zod v4 Schema"]
        EMB["gemini-embedding-001 (768-d + L2 Norm)"]
        FB["4-Model Fallback Gateway (Jittered Backoff)"]
    end

    subgraph DB ["MongoDB Atlas"]
        COL_S["subjects (Modules, Lab, Videos, ingestedPapers)"]
        COL_Q["questions (appearances, repeatCount, cachedAiAnswers)"]
        IDX["question_vector_index (768-d Cosine, 0.92)"]
    end

    MOD --> UP_SYL & UP_PYQ
    UP_SYL --> EXT --> COL_S
    UP_PYQ --> EXT --> EMB --> IDX
    UP_PYQ --> COL_Q & COL_S

    PYQ --> VS --> EMB --> IDX --> COL_Q
    ANS --> GEN --> COL_Q
    GEN -.->|"Cache miss only"| FB --> COL_Q
```

---

## Engineering Decisions & Trade-Offs

- **Manual L2 Normalization for Truncated 768-d Vectors (`lib/embeddings.ts`):** `gemini-embedding-001` only auto-normalizes full 3,072-d vectors; truncating down to 768 dimensions leaves uneven magnitudes. Adding manual L2 normalization scales every new embedding to unit length `1.0` while keeping the Atlas index on `cosine` similarity so historical unnormalized vectors remain accurate—and future migration to faster `dotProduct` indexing stays safe at scale.
- **Idempotent, Retry-Safe PYQ Ingestion (`app/api/upload/pyq/route.ts`):** Added duplicate-paper guards (`HTTP 409`) and explicit per-appearance skip logic (`continue` when `alreadyMergedFromThisPaper` is true) so retrying an interrupted upload does not duplicate previously inserted questions or inflate `repeatCount`.
- **Recorded-Marks Allowlisting & Mongoose `Map` Caching (`models/Question.ts`, `app/api/questions/[id]/answer/route.ts`):** Removed arbitrary custom mark inputs in the UI and enforced a server-side allowlist built from `question.appearances` (`HTTP 400` for unlisted marks). Aligned TypeScript typing from `Record<string, string>` to `Map<string, string>` to match Mongoose runtime `.get()` lookups, preventing single-question LLM cache-busting while serving repeat requests from MongoDB.
- **4-Model Gemini Fallback & Serverless Safeguards:** Routes LLM requests through a multi-model fallback gateway with jittered retry backoff and fast-fail `404` skipping, paired with upload size guards and Mongoose connection caching.
- **Stale-Response Protection in `PyqBank.tsx`:** Uses `AbortController` cleanup inside `useEffect` so rapid subject/filter switches cancel superseded network requests before they can overwrite newer UI results.

---

## Tech Stack

- **Framework & UI:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Shadcn/ui, React Markdown
- **Database & Vector Search:** MongoDB Atlas, Mongoose (Schemas & `Map` types), Atlas `$vectorSearch`
- **AI & Validation:** Google GenAI SDK (`@google/genai`), `gemini-embedding-001`, Zod v4 (`z.toJSONSchema()` + runtime `.parse()`)
- **Deployment:** Vercel (Fluid Compute serverless functions)

---

## Project Structure

```text
├── app/
│   ├── api/                 # Upload, vector search, and RAG answer API routes
│   ├── question/[id]/       # Question detail & cached AI answer view
│   └── page.tsx             # Main subject explorer page
├── components/
│   ├── ui/                  # Reusable UI primitives
│   ├── LabVivaTab.tsx
│   ├── PyqBank.tsx          # Search/filters with AbortController & error retry UI
│   ├── SyllabusTab.tsx
│   ├── UploadModal.tsx
│   └── VideosTab.tsx
├── lib/
│   ├── embeddings.ts        # 768-d embedding generation + manual L2 normalization
│   └── mongodb.ts           # Cached Mongoose connection helper
├── models/
│   ├── Question.ts          # Question schema + cachedAiAnswers Map
│   └── Subject.ts           # Subject schema + ingestedPapers tracking
└── types/
    └── exam.ts              # Shared TypeScript interfaces
```

---

## Local Setup

1. **Clone and install dependencies:**
   ```bash
   git clone [https://github.com/Manoj-kumar-gs/vtu-exam-sathi.git](https://github.com/Manoj-kumar-gs/vtu-exam-sathi.git)
   cd vtu-exam-sathi
   npm install
   ```

2. **Create `.env.local` in the project root:**
   ```env
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<db_name>
   GEMINI_API_KEY=<your_google_gemini_api_key>
   ADMIN_SECRET=<your_admin_upload_secret>
   ```
   *(Update variable names if your local config uses different keys for admin auth or model override.)*

3. **Create the MongoDB Atlas Vector Search index:**
   On your `questions` collection, create an index named `question_vector_index`:
   ```json
   {
     "fields": [
       {
         "type": "vector",
         "path": "embedding",
         "numDimensions": 768,
         "similarity": "cosine"
       }
     ]
   }
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.
