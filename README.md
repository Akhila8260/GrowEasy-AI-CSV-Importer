# GrowEasy CSV Importer

AI-powered CSV importer that takes a lead export in **any** column layout — Facebook Lead Ads, Google Ads, Excel sheets, real-estate CRM exports, sales reports, or a manually made spreadsheet — and uses Google Gemini to intelligently map it into GrowEasy's fixed CRM schema.

Built for the GrowEasy Software Developer (Intern / Full-Time) assignment.

---

## ✨ Features

**Frontend**
- Drag & drop + click-to-browse CSV upload
- Instant client-side CSV parsing and preview (no AI call yet) in a responsive, sticky-header, horizontally + vertically scrollable table
- Explicit **Confirm & Map with AI** step — nothing is sent to the backend until the user confirms
- Live progress while the AI works: a batch-by-batch progress bar plus a per-batch status grid (pending → processing → done/failed)
- Results view with **Imported** / **Skipped** tabs, summary stat cards, and one-click CSV export of either
- Light/dark mode (persisted, respects OS preference by default)
- Fully responsive, down to mobile
- A signature "pipeline" stepper (Source CSV → Preview → AI Mapping → CRM Review) that visualizes the whole import as a literal data pipeline

**Backend**
- `/api/extract` accepts parsed CSV rows and **never assumes fixed column names**
- Rows are split into batches and sent to Gemini concurrently (default 25 rows/batch, 3 batches in flight at a time)
- Streams live progress back to the browser as newline-delimited JSON (NDJSON) — this is what powers the real-time progress bar, not a fake timer
- Strict prompt + tool-use (forced structured output) so the model can't return malformed JSON
- Server-side validation is the actual source of truth, not just prompt instructions:
  - `crm_status` and `data_source` are hard-coerced to the allowed enum or `""` — a hallucinated value can never reach the output
  - `created_at` is checked against `new Date(...)`; anything unparseable becomes `""`
  - The "must have email or phone" skip rule is re-checked independently of what the model decided
- Automatic retry (up to 3 attempts, exponential backoff) per batch; if a batch still fails, its rows are marked skipped with an honest reason instead of silently disappearing
- Stateless — no database required

**AI prompt engineering** (the actual challenge in this assignment) lives in `lib/prompt.ts`. Key rules it enforces:
- Multiple emails/phones → first one wins, the rest are folded into `crm_note`
- Anything that doesn't map to a named field (remarks, disposition notes, extra identifiers) → `crm_note`
- `crm_status` and `data_source` are restricted to the exact allowed values from the assignment, or blank
- Any row with neither an email nor a phone number is skipped, not guessed at
- Newlines inside a mapped field are escaped so every record stays a single valid CSV/JSON row

**Bonus items implemented:** drag & drop, live progress indicators, streaming (NDJSON) responses, automatic retry per batch, virtualized preview/results tables (for large CSVs), dark mode, Dockerfile, sample CSVs to test with, this README.

---

## 🧱 Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) — one project for both frontend pages and backend API routes |
| Language | TypeScript |
| Styling | Tailwind CSS v4, custom design tokens (light/dark) |
| CSV parsing | PapaParse |
| Upload | react-dropzone |
| Virtualized tables | react-window |
| AI | Google Gemini (`@google/genai`), `responseSchema` for structured output |
| Icons | lucide-react |
| Database | None — stateless by design |

> The assignment lists "Node.js + Express" as the suggested backend. Next.js API routes **are** a Node.js backend — each route in `app/api/*/route.ts` deploys as its own serverless function on Vercel, giving the same effect as an Express server without running two separate services. The extraction logic itself (`lib/aiExtractor.ts`, `lib/batchProcessor.ts`) is written as plain, framework-agnostic functions, so it could be dropped into a standalone Express app in a few minutes if that's ever preferred.

---

## 📁 Project Structure

```
groweasy-csv-importer/
├── app/
│   ├── page.tsx                → main UI: upload → preview → processing → results
│   ├── layout.tsx              → fonts, metadata
│   ├── globals.css             → design tokens (light/dark)
│   └── api/extract/route.ts    → backend endpoint (streams NDJSON progress + result)
├── components/
│   ├── UploadZone.tsx          → drag & drop
│   ├── DataTable.tsx           → reusable virtualized table (preview + results)
│   ├── PipelineTrack.tsx       → signature stage stepper
│   ├── ProgressPanel.tsx       → live batch progress UI
│   ├── StatCard.tsx
│   └── ThemeToggle.tsx
├── lib/
│   ├── csvParser.ts            → client-side CSV parsing (PapaParse wrapper)
│   ├── csvExport.ts            → download results as CSV
│   ├── prompt.ts                → ⭐ the AI system prompt (core of the assignment)
│   ├── aiExtractor.ts          → single-batch Gemini call + retry logic
│   ├── batchProcessor.ts       → splits rows into batches, runs them, emits progress events
│   ├── validators.ts           → server-side enum/skip-rule enforcement
│   └── streamExtract.ts        → client-side NDJSON stream reader
├── types/crm.ts                 → CRM schema types + allowed enum values
├── sample-data/                 → 3 sample CSVs to test with (see below)
├── .env.example
├── Dockerfile
└── README.md
```

---

## 🚀 Running Locally

### Prerequisites
- Node.js 20+ and npm
- A free Google Gemini API key ([aistudio.google.com/apikey](https://aistudio.google.com/apikey) — no credit card required)

### Steps

```bash
# 1. Install dependencies
npm install

# 2. Set up environment variables
cp .env.example .env.local
# then open .env.local and paste your real key:
# GEMINI_API_KEY=AIza...

# 3. Run the dev server
npm run dev
```

Open **http://localhost:3000**. Try it with one of the sample files in `sample-data/`:
- `facebook-leads-export.csv` — Facebook-style export, includes multi-email/multi-phone rows and one row with no contact info (should be skipped)
- `google-ads-export.csv` — different column names again, includes a bot-like row with no contact info
- `manual-spreadsheet-messy.csv` — deliberately ambiguous headers ("Lead", "Contact No.", "Mail", "Stage") to stress-test the AI mapping

### Environment variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | ✅ yes | — | Your Google Gemini API key |
| `GEMINI_MODEL` | no | `gemini-2.5-flash` | Override the model used for extraction |
| `AI_BATCH_SIZE` | no | `25` | Rows sent to Gemini per batch |

### Running with Docker (optional)

```bash
docker build -t groweasy-csv-importer .
docker run -p 3000:3000 --env-file .env.local groweasy-csv-importer
```

---

## ☁️ Deploying to Vercel

Because frontend and backend live in one Next.js app, deployment is a single step — Vercel automatically turns `app/api/extract/route.ts` into its own serverless function under the same domain as the UI.

1. Push this project to a **public GitHub repository**.
2. Go to [vercel.com](https://vercel.com) → **Add New… → Project** → import your GitHub repo.
3. In **Environment Variables**, add:
   - `GEMINI_API_KEY` = your key
   - (optional) `GEMINI_MODEL`, `AI_BATCH_SIZE`
4. Click **Deploy**. In about a minute you'll get a live URL like `https://your-project.vercel.app`.
5. Test it end-to-end with a sample CSV before submitting.

That URL is your **"Hosted application URL"** for the submission email.

---

## 🧪 How the AI Mapping Works (for reviewers)

1. Frontend parses the CSV and shows the raw preview — **no AI call happens here**.
2. On "Confirm", all parsed rows are POSTed to `/api/extract` as JSON.
3. The backend splits rows into batches (`AI_BATCH_SIZE`, default 25) and sends each batch to Gemini with:
   - A system prompt describing the exact CRM schema, the two closed enums, and every merge/skip rule from the assignment (`lib/prompt.ts`)
   - A **strict `responseSchema` + `responseMimeType: "application/json"`** so the response is always structured JSON, never free text that needs regex-parsing
4. Each batch's output is run through `sanitizeCrmRecord()` — a hard server-side gate, not just a prompt instruction, so `crm_status`/`data_source` literally cannot contain anything outside the allowed list in the final output.
5. Batches run concurrently (3 at a time) and retry up to 3× on failure; progress events stream to the browser live via NDJSON so the UI shows real batch-by-batch status, not a spinner guessing at time.
6. The final response aggregates every batch into `{ imported, skipped, totalImported, totalSkipped, totalBatches, batchesFailed }`.

---

## 📤 Submission Checklist

- [ ] Deployed app URL from Vercel
- [ ] This repo pushed to a public GitHub repository
- [ ] Confirm `.env.local` / API keys are **not** committed (already in `.gitignore`)
- [ ] Email `varun@groweasy.ai` with: hosted URL, GitHub URL, and the position you're applying for (Intern / Full-Time)
- [ ] Submit before **12 July 2026**
