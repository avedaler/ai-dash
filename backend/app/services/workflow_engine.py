"""
Workflow Trigger Engine — event-driven workflow execution.
Listens for events and executes matching workflow steps.

Workflows are JSON-based:
{
  "trigger": "new_memory",
  "steps": ["summarize", "extract_tasks", "create_task"]
}
"""

import json
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.memory import Memory
from app.models.signal import Signal
from app.models.task import Task
from app.models.workflow import Workflow
from app.services import redis_service


# ── Step Executors ───────────────────────────────────────────────────────────

async def _step_summarize(db: AsyncSession, context: dict) -> dict:
    """Summarize content from context."""
    content = context.get("content", "")
    if not content:
        return context

    if settings.OPENAI_API_KEY or settings.ANTHROPIC_API_KEY:
        from app.services.llm import chat_completion
        summary = await chat_completion(
            messages=[{"role": "user", "content": f"Summarize this in 2-3 sentences:\n\n{content[:2000]}"}],
            temperature=0.3,
            max_tokens=200,
        )
        context["summary"] = summary.strip()
    else:
        context["summary"] = content[:200] + "..." if len(content) > 200 else content

    return context


async def _step_extract_tasks(db: AsyncSession, context: dict) -> dict:
    """Extract action items from content."""
    content = context.get("content", "")
    if not content:
        return context

    tasks = []
    if settings.OPENAI_API_KEY or settings.ANTHROPIC_API_KEY:
        from app.services.llm import chat_completion
        result = await chat_completion(
            messages=[{"role": "user", "content": (
                "Extract action items from this text. "
                "Return a JSON array of strings, each being a task. "
                "Return [] if no tasks found.\n\n"
                f"Text:\n{content[:2000]}"
            )}],
            temperature=0.1,
            max_tokens=500,
        )
        try:
            result = result.strip()
            if result.startswith("```"):
                import re
                result = re.sub(r"```\w*\n?", "", result).strip()
            tasks = json.loads(result)
            if not isinstance(tasks, list):
                tasks = []
        except Exception:
            tasks = []

    context["extracted_tasks"] = tasks
    return context


async def _step_create_task(db: AsyncSession, context: dict) -> dict:
    """Create tasks from extracted action items."""
    tasks = context.get("extracted_tasks", [])
    created = []
    for task_title in tasks:
        if isinstance(task_title, str) and task_title.strip():
            task = Task(
                title=task_title.strip()[:255],
                status="pending",
                priority="medium",
                project_id=context.get("project_id"),
            )
            db.add(task)
            created.append(task_title)

    if created:
        await db.flush()
    context["tasks_created"] = len(created)
    return context


async def _step_create_signal(db: AsyncSession, context: dict) -> dict:
    """Create a signal from context."""
    title = context.get("title", "Automated Signal")
    summary = context.get("summary", context.get("content", "")[:200])

    signal = Signal(
        type=context.get("signal_type", "internal"),
        title=title,
        summary=summary,
        source="workflow",
        urgency=context.get("urgency", "medium"),
        project_id=context.get("project_id"),
    )
    db.add(signal)
    await db.flush()
    context["signal_id"] = signal.id
    return context


async def _step_notify(db: AsyncSession, context: dict) -> dict:
    """Publish a notification event."""
    await redis_service.publish_event("aidash:notifications", {
        "type": "workflow_step",
        "workflow_id": context.get("workflow_id"),
        "message": context.get("summary", "Workflow step completed"),
    })
    return context


# Step registry
STEP_REGISTRY = {
    "summarize": _step_summarize,
    "extract_tasks": _step_extract_tasks,
    "create_task": _step_create_task,
    "create_signal": _step_create_signal,
    "notify": _step_notify,
}


# ── Engine ───────────────────────────────────────────────────────────────────

async def execute_workflow(
    db: AsyncSession,
    workflow: Workflow,
    trigger_data: dict,
) -> dict:
    """Execute a workflow's steps sequentially."""
    if not workflow.steps:
        return {"status": "no_steps"}

    context = {**trigger_data, "workflow_id": workflow.id}
    results = []

    for i, step in enumerate(workflow.steps):
        step_name = step if isinstance(step, str) else step.get("action", "")
        executor = STEP_REGISTRY.get(step_name)

        if executor:
            try:
                context = await executor(db, context)
                results.append({"step": step_name, "status": "completed"})
            except Exception as e:
                results.append({"step": step_name, "status": "error", "error": str(e)})
                break
        else:
            results.append({"step": step_name, "status": "skipped", "reason": "unknown step"})

        # Update workflow progress
        workflow.current_step = i
        await db.flush()

    await db.commit()
    return {"status": "completed", "steps": results, "context": context}


async def trigger_workflows(
    db: AsyncSession,
    event_type: str,
    event_data: dict,
):
    """Find and execute workflows matching the given trigger event."""
    # Find active workflows with matching triggers
    result = await db.execute(
        select(Workflow).where(Workflow.status == "active")
    )
    workflows = result.scalars().all()

    for wf in workflows:
        if not wf.steps:
            continue

        # Check if workflow has a matching trigger
        # Triggers can be in the first step or in workflow metadata
        trigger = None
        if isinstance(wf.steps, list) and wf.steps:
            first = wf.steps[0]
            if isinstance(first, dict):
                trigger = first.get("trigger")

        # Also check workflow name/description for trigger hints
        if not trigger:
            name_lower = (wf.name or "").lower()
            if event_type == "new_memory" and "memory" in name_lower:
                trigger = "new_memory"
            elif event_type == "new_signal" and "signal" in name_lower:
                trigger = "new_signal"

        if trigger == event_type:
            await execute_workflow(db, wf, event_data)
