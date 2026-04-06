# AI DASH — Unified AI Operating Dashboard

## What is this?

AI DASH is an executive AI command center with three core modules:

- **Thinklog** — capture, structure, memory (voice notes, ideas, meetings → structured knowledge)
- **Asita** — assistant, routing, execution (user-facing agent that routes to specialist agents)
- **Intelflow** — signals, monitoring, intelligence (markets, competitors, strategic developments)

**Core loop:** Capture → Understand → Connect → Recommend → Approve → Execute → Learn

The moat is shared context + structured memory + coordinated workflows, not individual bot capabilities. All implementation decisions should reinforce the "one brain, many agents" philosophy.

## Architecture

5 layers: UI Dashboard → Agent Orchestration → Shared Memory → Integration → Execution/Approval

## Tech Stack

- **Frontend:** Next.js + React + Tailwind CSS (`frontend/`)
- **Backend:** FastAPI + SQLAlchemy (`backend/`)
- **Database:** SQLite (dev) / PostgreSQL + pgvector (prod)
- **Cache:** Redis (optional in dev)
- **LLM:** OpenAI + Anthropic APIs
- **Orchestration:** Custom agent engine (`backend/app/services/agent_engine.py`)

## Project Structure

```
backend/
  app/
    models/       # SQLAlchemy models (user, agent, task, signal, memory, etc.)
    routers/      # FastAPI route handlers
    schemas/      # Pydantic request/response schemas
    services/     # Business logic (agent_engine, llm, memory_pipeline, workflow_engine)
  scripts/        # Seed data, utilities
  requirements.txt

frontend/
  src/
    app/          # Next.js app router pages (dashboard, chat, agents, tasks, signals, etc.)
    components/   # Layout (AppShell, Sidebar, Topbar) and UI components
    stores/       # Zustand stores (auth, ui)
    lib/          # API client
    types/        # TypeScript type definitions

deploy/           # nginx, systemd, and deployment scripts
```

## Getting Started

```bash
# Backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp ../.env.example ../.env  # edit secrets
uvicorn app.main:app --reload

# Frontend
cd frontend
npm install
npm run dev
```

## Key Agents

- **Asita** (`asita`) — Chief of Staff agent, general routing and task management
- **Thinklog** (`thinklog`) — Knowledge capture and memory structuring
- **Intelflow** (`intelflow`) — Signal monitoring and intelligence analysis

Chat supports `@agent` routing (e.g., `@asita`, `@thinklog`, `@intelflow`).

## Conventions

- Backend uses async SQLAlchemy with dependency injection via `deps.py`
- Frontend uses Zustand for state management
- Auth is JWT-based (stored in localStorage)
- All API calls go through `frontend/src/lib/api.ts`
