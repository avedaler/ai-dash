"""
Capture endpoints — the primary way to ingest data into the memory system.
POST /capture/text   — capture raw text
POST /capture/audio  — capture audio file (transcribed via Whisper)
POST /capture/file   — capture document (text extracted)
"""

import os
import tempfile
import uuid

from fastapi import APIRouter, Depends, File, Form, UploadFile, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional

from app.deps import get_current_user, get_db
from app.models.user import User
from app.schemas.schemas import MemoryResponse
from app.services.memory_pipeline import process_memory

router = APIRouter(prefix="/capture", tags=["capture"])


# ── Text Capture ─────────────────────────────────────────────────────────────

@router.post("/text", response_model=MemoryResponse, status_code=201)
async def capture_text(
    content: str = Form(...),
    title: Optional[str] = Form(None),
    type: Optional[str] = Form(None),
    project_id: Optional[str] = Form(None),
    tags: Optional[str] = Form(None),  # comma-separated
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Capture raw text through the full memory pipeline."""
    if not content.strip():
        raise HTTPException(status_code=400, detail="Content cannot be empty")

    tag_list = [t.strip() for t in tags.split(",") if t.strip()] if tags else None

    memory = await process_memory(
        db=db,
        content=content,
        source="text",
        title=title,
        memory_type=type,
        project_id=project_id,
        tags=tag_list,
    )
    return memory


# ── Audio Capture ────────────────────────────────────────────────────────────

@router.post("/audio", response_model=MemoryResponse, status_code=201)
async def capture_audio(
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    project_id: Optional[str] = Form(None),
    tags: Optional[str] = Form(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Capture audio file — transcribes via Whisper, then processes through memory pipeline."""
    from app.config import settings

    if not settings.OPENAI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Audio transcription requires OPENAI_API_KEY to be configured"
        )

    # Validate file type
    allowed = {"audio/mpeg", "audio/wav", "audio/mp4", "audio/webm", "audio/ogg", "audio/flac"}
    if file.content_type and file.content_type not in allowed:
        raise HTTPException(status_code=400, detail=f"Unsupported audio format: {file.content_type}")

    # Save to temp file for Whisper API
    suffix = os.path.splitext(file.filename or "audio.wav")[1]
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    try:
        content = await file.read()
        tmp.write(content)
        tmp.close()

        # Transcribe
        from app.services.llm import transcribe_audio
        transcript = await transcribe_audio(tmp.name)

        if not transcript.strip():
            raise HTTPException(status_code=400, detail="Could not transcribe audio — no speech detected")

        tag_list = [t.strip() for t in tags.split(",") if t.strip()] if tags else []
        tag_list.append("voice-note")

        memory = await process_memory(
            db=db,
            content=transcript,
            source="audio",
            title=title or f"Voice note — {file.filename}",
            project_id=project_id,
            tags=tag_list,
        )
        return memory
    finally:
        os.unlink(tmp.name)


# ── File Capture ─────────────────────────────────────────────────────────────

@router.post("/file", response_model=MemoryResponse, status_code=201)
async def capture_file(
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    project_id: Optional[str] = Form(None),
    tags: Optional[str] = Form(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Capture a text-based document file — extracts text and processes through pipeline."""
    # Read file content
    raw = await file.read()

    # Attempt text extraction
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        try:
            text = raw.decode("latin-1")
        except Exception:
            raise HTTPException(status_code=400, detail="Could not extract text from file")

    if not text.strip():
        raise HTTPException(status_code=400, detail="File appears to be empty")

    tag_list = [t.strip() for t in tags.split(",") if t.strip()] if tags else []
    tag_list.append("file-upload")

    memory = await process_memory(
        db=db,
        content=text,
        source="file",
        title=title or file.filename or "Uploaded file",
        project_id=project_id,
        tags=tag_list,
        agent_id=None,
    )
    return memory
