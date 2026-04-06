import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db
from app.routers import (
    agents,
    approvals,
    auth,
    capture,
    chat,
    dashboard,
    memory,
    predictions,
    projects,
    signals,
    tasks,
    workflows,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


app = FastAPI(
    title="AI DASH API",
    description="Backend API for the AI DASH unified AI command center",
    version="0.1.0",
    lifespan=lifespan,
)

ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3002",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
    "http://127.0.0.1:3002",
]

# Add production origins from environment
prod_origin = os.getenv("CORS_ORIGIN")
if prod_origin:
    ALLOWED_ORIGINS.extend([o.strip() for o in prod_origin.split(",") if o.strip()])

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(agents.router, prefix="/api")
app.include_router(capture.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(signals.router, prefix="/api")
app.include_router(predictions.router, prefix="/api")
app.include_router(memory.router, prefix="/api")
app.include_router(tasks.router, prefix="/api")
app.include_router(approvals.router, prefix="/api")
app.include_router(projects.router, prefix="/api")
app.include_router(workflows.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")


@app.get("/api/health")
async def health():
    return {"status": "ok"}
