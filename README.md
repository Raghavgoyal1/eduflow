# EduFlow — Full Setup & Operating Guide (No Docker, VS Code)

This project has 4 moving pieces that all run as local processes, opened as
separate terminals inside **VS Code**. Inside n8n itself there are now
**5 separate workflows** — one Router plus one standalone workflow per
agent — each with its own webhook, so every agent can be built, tested, and
called independently:

```
Next.js (frontend, :3000)
   │
   ▼
FastAPI (backend, :8000)
   │
   ▼
n8n — EduFlow Router (:5678/webhook/student-query)
   │
   ├──► Tutor Agent   (:5678/webhook/tutor-agent)   ──► Gemini API
   ├──► Quiz Agent    (:5678/webhook/quiz-agent)    ──► Gemini API
   ├──► Notes Agent   (:5678/webhook/notes-agent)   ──► Gemini API
   └──► Planner Agent (:5678/webhook/planner-agent) ──► Gemini API
   │
   ▼
PostgreSQL (:5432)
```

The Router decides (via a small Gemini classification call) which agent(s)
a query needs, then makes an HTTP call to that agent's own webhook and
merges the responses. Because each agent is its own workflow, you can also
call `http://localhost:5678/webhook/quiz-agent` (etc.) directly — useful for
testing one agent in isolation, or for the frontend to hit a single agent
without going through the router.

---

## 0. Prerequisites

Install these once, globally on your machine:

- **Node.js 18+** — https://nodejs.org (includes npm)
- **Python 3.10+** — https://python.org
- **PostgreSQL** — https://www.postgresql.org/download/
- **VS Code** — https://code.visualstudio.com
- A **Gemini API key** — https://aistudio.google.com/app/apikey

VS Code extensions worth installing: `Python` (Microsoft), `ES7+ React`,
`PostgreSQL` (Chris Kolkman) — optional but helpful.

Verify installs:
```bash
node -v
python3 --version
psql --version
```

---

## 1. Open the Project in VS Code

Unzip/copy this `eduflow/` folder anywhere, then:
```bash
code eduflow
```
You'll use VS Code's **integrated terminal** (`` Ctrl+` ``) and open **4 separate
terminal tabs** — one per service. Click the `+` in the terminal panel to add
tabs, or use the split-terminal icon.

---

## 2. Set Up PostgreSQL

**Terminal 1:**

Create the database:
```bash
psql -U postgres -c "CREATE DATABASE eduflow;"
```
Load the schema:
```bash
psql -U postgres -d eduflow -f db/schema.sql
```
Verify tables exist:
```bash
psql -U postgres -d eduflow -c "\dt"
```
You should see `students`, `queries`, `notes`, `quizzes`, `study_plans`.

Leave Postgres running as a background service (on macOS: `brew services start postgresql@16`,
on Windows it runs automatically as a service after install, on Linux:
`sudo service postgresql start`).

---

## 3. Set Up and Run n8n

**Terminal 2:**

Install n8n globally (one-time):
```bash
npm install -g n8n
```
Start it:
```bash
n8n start
```
Open **http://localhost:5678** in your browser and create your local owner
account (first run only).

### Import all 5 workflows

You must import **each file separately** — n8n imports one workflow per file.

In the n8n UI: **Workflows → Import from File**, and do this once for each of:

1. `n8n/Tutor_Agent.json`
2. `n8n/Quiz_Agent.json`
3. `n8n/Notes_Agent.json`
4. `n8n/Planner_Agent.json`
5. `n8n/EduFlow_Router.json` (import this one last)

After importing, you'll have 5 separate workflows listed on your n8n
dashboard: **Tutor Agent**, **Quiz Agent**, **Notes Agent**, **Planner
Agent**, **EduFlow Router**.

### Add your Gemini credential (once, reused everywhere)

1. Open **Tutor Agent** → click the **"Gemini - Tutor"** HTTP Request node.
2. Next to **Credential for Query Auth**, click **Create New**.
3. Choose credential type **Query Auth**.
4. Set:
   - **Name:** `key`
   - **Value:** *your Gemini API key*
5. Save it as `Gemini API Key`.
6. Now go to each of the other 4 Gemini HTTP Request nodes — one in
   **Quiz Agent**, one in **Notes Agent**, one in **Planner Agent**, and one
   in **EduFlow Router** (the "Router Agent (Gemini)" node) — and on each,
   set the credential dropdown to the same saved **`Gemini API Key`**.
   n8n credentials are shared across all workflows in your instance, so you
   only create it once.

### Activate every workflow

Open each of the 5 workflows and toggle **Active** (top-right) to ON —
**do this for all 5**, not just the Router. The Router calls the other 4
over HTTP, so if an agent workflow isn't active, its webhook won't respond
and the Router's call to it will fail.

Your webhook URLs are now live:
```
http://localhost:5678/webhook/student-query    (Router — call this from the frontend)
http://localhost:5678/webhook/tutor-agent       (Tutor — also callable standalone)
http://localhost:5678/webhook/quiz-agent        (Quiz — also callable standalone)
http://localhost:5678/webhook/notes-agent       (Notes — also callable standalone, accepts PDF upload)
http://localhost:5678/webhook/planner-agent     (Planner — also callable standalone)
```

### Test each agent standalone first (recommended before testing the Router)

```bash
curl -X POST http://localhost:5678/webhook/tutor-agent \
  -H "Content-Type: application/json" \
  -d '{"query":"Explain recursion"}'

curl -X POST http://localhost:5678/webhook/quiz-agent \
  -H "Content-Type: application/json" \
  -d '{"query":"Python basics"}'

curl -X POST http://localhost:5678/webhook/notes-agent \
  -H "Content-Type: application/json" \
  -d '{"query":"Photosynthesis converts light energy into chemical energy..."}'

curl -X POST http://localhost:5678/webhook/planner-agent \
  -H "Content-Type: application/json" \
  -d '{"goal":"Become an AI Engineer"}'
```
Each should return its own small JSON payload (e.g. `{"agent":"tutor","lesson":"..."}`).
Fix any single agent here before testing the full Router — it's much
easier to debug one workflow at a time.

### Test the full Router (calls all 4 agents together)
```bash
curl -X POST http://localhost:5678/webhook/student-query \
  -H "Content-Type: application/json" \
  -d '{"query":"Teach me Python and create a quiz"}'
```
You should get back JSON with a `results` array containing tutor + quiz output.

> **Note on multi-intent queries:** the Merge node combines whichever
> branches the Switch activated. If n8n's Merge node in your version waits
> for all 4 inputs, open the Merge node and set its mode to **Append** so it
> passes through data from whichever branches actually ran.

> **Uploading a PDF to the Notes Agent:** call it with multipart form data
> instead of JSON, e.g. `curl -X POST http://localhost:5678/webhook/notes-agent -F "data=@mynotes.pdf"`.
> The workflow detects the binary file and runs PDF extraction automatically
> before summarizing; if no file is attached it falls back to summarizing
> the `query`/`content` text field instead.

---

## 4. Set Up and Run FastAPI Backend

**Terminal 3:**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```
Create a `.env` file (or just export vars) with your DB connection:
```bash
# backend/.env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/eduflow
N8N_WEBHOOK_URL=http://localhost:5678/webhook/student-query
```
Run the server:
```bash
uvicorn main:app --reload --port 8000
```
Check it's alive:
```bash
curl http://localhost:8000/health
```

Test the full pipeline (Frontend-shaped request → FastAPI → n8n → Gemini → Postgres):
```bash
curl -X POST http://localhost:8000/api/query \
  -H "Content-Type: application/json" \
  -d '{"query":"Explain recursion and quiz me"}'
```
Then confirm it was logged:
```bash
psql -U postgres -d eduflow -c "SELECT * FROM queries ORDER BY id DESC LIMIT 1;"
```

---

## 5. Set Up and Run Next.js Frontend

**Terminal 4:**

The `frontend/` folder is now a complete, ready-to-run Next.js 14 (App
Router + TypeScript) project — `package.json`, `tsconfig.json`,
`next.config.mjs`, `app/layout.tsx`, `app/globals.css`, `app/page.tsx`, and
`lib/api.ts` are all included. No scaffolding step needed.

```bash
cd frontend
npm install
cp .env.local.example .env.local   # defaults to http://localhost:8000, edit if needed
npm run dev
```
Open **http://localhost:3000**, type a query like *"Teach me Python and
create a quiz"*, and you'll see live results from all 4 agents rendered on
the page, each in its own color-coded card (tutor lesson, quiz questions,
notes summary, or planner roadmap).

---

## 6. Daily Startup Sequence

Once everything above is configured once, your day-to-day loop is just:

```bash
# Terminal 1 — Postgres (skip if it auto-starts as a service)
sudo service postgresql start        # or brew services start postgresql@16

# Terminal 2 — n8n
n8n start

# Terminal 3 — FastAPI
cd backend && source venv/bin/activate && uvicorn main:app --reload --port 8000

# Terminal 4 — Next.js
cd frontend && npm run dev
```

Then open http://localhost:3000 and use the app. In n8n's UI you can watch
each execution live under **Executions** — very useful for debugging which
agent branch fired and what Gemini returned.

---

## 7. Adding Authentication (Clerk or Supabase)

- Install `@clerk/nextjs` or `@supabase/supabase-js` in the frontend, wrap
  the app in their provider, and get the session/JWT on the client.
- Send it as a `Authorization: Bearer <token>` header in `sendStudentQuery`.
- In `backend/main.py`, the `authorization` header is already received —
  add JWT verification there (Clerk: `clerk-sdk-python`; Supabase: verify
  against your JWT secret) and replace the trusted `student_id` from the
  request body with the verified one before logging to Postgres.

---

## 8. Deploying Later (Render + Vercel)

- **n8n** → Render Web Service, start command `n8n start`, add env vars
  `N8N_BASIC_AUTH_ACTIVE=true` + credentials, persist `~/.n8n` via a Render
  Disk.
- **FastAPI** → Render Web Service, start command
  `uvicorn main:app --host 0.0.0.0 --port $PORT`.
- **Postgres** → Render Postgres (managed), copy its connection string into
  `DATABASE_URL` for the FastAPI service.
- **Next.js** → Vercel, set `NEXT_PUBLIC_BACKEND_URL` to your deployed
  FastAPI URL.
- Update the n8n Webhook node's expected origin / FastAPI's
  `N8N_WEBHOOK_URL` to point at the deployed n8n instance's public webhook
  URL instead of `localhost`.

---

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `curl` to n8n webhook hangs/404 | Workflow not **Activated**, or you used `webhook-test/...` instead of `webhook/...` |
| Gemini node returns 400 | API key missing/invalid on that specific node's credential |
| FastAPI `/api/query` 502 | n8n not running, or `N8N_WEBHOOK_URL` wrong in `backend/.env` |
| Nothing logged in Postgres | `DATABASE_URL` wrong, or Postgres service not running |
| CORS error in browser console | Confirm FastAPI's `allow_origins` includes your frontend's actual URL/port |
