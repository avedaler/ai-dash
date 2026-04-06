"""Seed the database with demo data."""
import asyncio
import sys
import uuid
from datetime import datetime, timedelta
from pathlib import Path

# Ensure the project root is on sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from passlib.context import CryptContext

from app.database import async_session_factory, init_db
from app.models.agent import Agent
from app.models.approval import Approval
from app.models.memory import Memory
from app.models.project import Project
from app.models.signal import Signal
from app.models.task import Task
from app.models.user import User
from app.models.workflow import Workflow

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def uid() -> str:
    return str(uuid.uuid4())


async def seed():
    await init_db()

    async with async_session_factory() as db:
        # ── Demo user ─────────────────────────────────────────────────────
        demo_user_id = uid()
        demo_user = User(
            id=demo_user_id,
            email="demo@aidash.com",
            name="Demo User",
            password_hash=pwd_context.hash("demo123"),
            role="admin",
            settings={"theme": "dark", "notifications": True},
        )
        db.add(demo_user)
        await db.flush()  # Flush user first for FK references

        # ── Agents ────────────────────────────────────────────────────────
        asita_id = uid()
        thinklog_id = uid()
        intelflow_id = uid()

        agents = [
            Agent(
                id=asita_id,
                slug="asita",
                name="Asita",
                description="Chief of Staff AI that orchestrates workflows, manages priorities, and keeps the team aligned.",
                role="Chief of Staff",
                status="active",
                tools=["schedule", "delegate", "summarize", "notify"],
                config={"personality": "professional", "response_style": "concise"},
                icon_url="/icons/asita.svg",
            ),
            Agent(
                id=thinklog_id,
                slug="thinklog",
                name="Thinklog",
                description="Knowledge Architect that captures, organizes, and retrieves organizational knowledge.",
                role="Knowledge Architect",
                status="active",
                tools=["search", "index", "summarize", "tag", "link"],
                config={"personality": "analytical", "response_style": "detailed"},
                icon_url="/icons/thinklog.svg",
            ),
            Agent(
                id=intelflow_id,
                slug="intelflow",
                name="Intelflow",
                description="Intelligence Analyst that monitors signals, identifies patterns, and surfaces actionable insights.",
                role="Intelligence Analyst",
                status="active",
                tools=["monitor", "analyze", "alert", "report"],
                config={"personality": "observant", "response_style": "structured"},
                icon_url="/icons/intelflow.svg",
            ),
        ]
        db.add_all(agents)
        await db.flush()  # Flush agents for FK references

        # ── Projects ──────────────────────────────────────────────────────
        proj_ids = [uid(), uid(), uid()]
        projects = [
            Project(
                id=proj_ids[0],
                name="Product Launch Q2",
                description="Coordinate the Q2 product launch across marketing, engineering, and sales.",
                status="active",
                owner_id=demo_user_id,
            ),
            Project(
                id=proj_ids[1],
                name="Competitor Analysis",
                description="Ongoing competitive intelligence gathering and analysis.",
                status="active",
                owner_id=demo_user_id,
            ),
            Project(
                id=proj_ids[2],
                name="Internal Knowledge Base",
                description="Build and maintain the company knowledge repository.",
                status="active",
                owner_id=demo_user_id,
            ),
        ]
        db.add_all(projects)
        await db.flush()  # Flush projects for FK references

        # ── Signals ───────────────────────────────────────────────────────
        now = datetime.utcnow()
        signal_data = [
            ("market", "AI Market Growth Forecast Updated", "Analysts project 40% YoY growth in enterprise AI adoption.", "MarketWatch", "high", proj_ids[0], intelflow_id, False),
            ("competitor", "Competitor X Raises Series C", "Competitor X announced $85M Series C to expand AI platform.", "TechCrunch", "high", proj_ids[1], intelflow_id, False),
            ("news", "New EU AI Regulation Draft Released", "EU publishes updated draft for AI Act compliance requirements.", "Reuters", "medium", None, intelflow_id, False),
            ("internal", "Engineering Sprint Velocity Down 15%", "Last sprint showed decreased velocity, possibly due to tech debt.", "Jira Analytics", "medium", proj_ids[0], asita_id, True),
            ("risk", "Supply Chain Delay for Hardware", "Component supplier warns of 3-week delay on GPU shipments.", "Procurement Team", "critical", proj_ids[0], intelflow_id, False),
            ("opportunity", "Partnership Lead from Conference", "Promising partnership opportunity with DataCorp identified at AI Summit.", "Sales Team", "high", proj_ids[0], asita_id, False),
            ("market", "Customer Churn Rate Improving", "Monthly churn dropped from 4.2% to 3.1% after product improvements.", "Analytics Dashboard", "low", proj_ids[0], intelflow_id, True),
            ("competitor", "Competitor Y Launches New Feature", "Competitor Y released automated workflow builder targeting SMBs.", "ProductHunt", "medium", proj_ids[1], intelflow_id, False),
            ("news", "AI Safety Standards Published by NIST", "NIST releases comprehensive framework for AI system safety testing.", "NIST.gov", "low", None, intelflow_id, True),
            ("internal", "New Hire Onboarding Completed", "Three new engineers completed onboarding and joined sprint teams.", "HR System", "low", proj_ids[0], asita_id, True),
            ("risk", "API Rate Limit Issues Reported", "Multiple clients reporting 429 errors during peak hours.", "Support Tickets", "high", proj_ids[0], intelflow_id, False),
            ("opportunity", "Government RFP for AI Platform", "Federal agency released RFP matching our capabilities.", "GovContracts.com", "critical", None, intelflow_id, False),
        ]
        for i, (stype, title, summary, source, urgency, pid, aid, read) in enumerate(signal_data):
            db.add(Signal(
                id=uid(),
                type=stype,
                title=title,
                summary=summary,
                source=source,
                urgency=urgency,
                project_id=pid,
                agent_id=aid,
                read=read,
                metadata_={"source_confidence": 0.85 + (i % 5) * 0.03},
            ))

        # ── Tasks ─────────────────────────────────────────────────────────
        task_data = [
            ("Finalize Q2 launch timeline", "Create detailed timeline with milestones for product launch.", "in_progress", "high", asita_id, demo_user_id, proj_ids[0], 5),
            ("Prepare competitive analysis report", "Compile findings from last month into executive summary.", "pending", "high", intelflow_id, None, proj_ids[1], 7),
            ("Update knowledge base structure", "Reorganize categories and tags for better discoverability.", "in_progress", "medium", thinklog_id, None, proj_ids[2], 10),
            ("Review API rate limiting strategy", "Analyze current rate limits and propose improvements.", "pending", "critical", None, demo_user_id, proj_ids[0], 3),
            ("Draft partnership proposal for DataCorp", "Create initial partnership proposal based on conference conversation.", "pending", "high", asita_id, demo_user_id, proj_ids[0], 14),
            ("Audit agent response quality", "Review last 100 agent interactions for quality metrics.", "blocked", "medium", thinklog_id, None, None, 21),
            ("Set up monitoring dashboards", "Configure real-time dashboards for key business metrics.", "done", "medium", intelflow_id, demo_user_id, proj_ids[0], -3),
            ("Onboard new team members to DASH", "Walk through platform features and set up accounts.", "done", "low", asita_id, demo_user_id, None, -7),
        ]
        for title, desc, status, priority, agent_id, user_id, pid, days_offset in task_data:
            db.add(Task(
                id=uid(),
                title=title,
                description=desc,
                status=status,
                priority=priority,
                assigned_agent_id=agent_id,
                assigned_user_id=user_id,
                project_id=pid,
                due_at=now + timedelta(days=days_offset),
            ))

        # ── Memory items ──────────────────────────────────────────────────
        memory_data = [
            ("decision", "Adopted microservices architecture", "Team decided to migrate from monolith to microservices for better scalability. Key factor was the need for independent deployments.", thinklog_id, proj_ids[0], ["architecture", "decision", "engineering"]),
            ("insight", "Customer preference for AI transparency", "Analysis of support tickets reveals 73% of enterprise customers prioritize explainable AI over raw performance.", intelflow_id, proj_ids[1], ["customers", "transparency", "insight"]),
            ("note", "Weekly standup format change", "Starting next sprint, standups will be async via DASH chat. Agents will compile status updates automatically.", asita_id, None, ["process", "meetings", "async"]),
            ("reference", "API Authentication Guide", "Comprehensive guide for implementing JWT-based auth with refresh tokens across all microservices.", thinklog_id, proj_ids[2], ["api", "auth", "documentation"]),
            ("log", "Intelflow calibration completed", "Completed sentiment analysis model recalibration. Accuracy improved from 0.82 to 0.89 on validation set.", intelflow_id, proj_ids[1], ["model", "calibration", "ml"]),
        ]
        for mtype, title, content, agent_id, pid, tags in memory_data:
            db.add(Memory(
                id=uid(),
                type=mtype,
                title=title,
                content=content,
                source_agent_id=agent_id,
                project_id=pid,
                tags=tags,
            ))

        # ── Approvals ─────────────────────────────────────────────────────
        approval_data = [
            ("workflow", "Approve launch sequence initiation", asita_id),
            ("agent_action", "Allow Intelflow to contact external API", intelflow_id),
            ("decision", "Approve budget increase for GPU procurement", asita_id),
            ("task", "Approve auto-assignment of support tickets to Asita", asita_id),
        ]
        for atype, notes, agent_id in approval_data:
            db.add(Approval(
                id=uid(),
                type=atype,
                reference_id=uid(),
                requested_by_agent=agent_id,
                assigned_to_user=demo_user_id,
                status="pending",
                notes=notes,
            ))

        # --- Workflows ---
        workflow_data = [
            {
                "name": "Meeting Capture Pipeline",
                "description": "Voice note added → Thinklog summarizes → Asita extracts tasks",
                "status": "active",
                "current_step": 1,
                "steps": [
                    {"name": "Capture", "agent_slug": "thinklog", "action": "transcribe_and_summarize", "status": "done"},
                    {"name": "Extract Tasks", "agent_slug": "asita", "action": "extract_tasks", "status": "running"},
                    {"name": "Notify", "agent_slug": "asita", "action": "send_notifications", "status": "pending"},
                ],
            },
            {
                "name": "Signal Detection Pipeline",
                "description": "Signal detected → Intelflow scores relevance → Strategy recommends action",
                "status": "active",
                "current_step": 0,
                "steps": [
                    {"name": "Detect", "agent_slug": "intelflow", "action": "scan_sources", "status": "running"},
                    {"name": "Score", "agent_slug": "intelflow", "action": "score_relevance", "status": "pending"},
                    {"name": "Recommend", "agent_slug": "asita", "action": "draft_recommendation", "status": "pending"},
                    {"name": "Approve", "agent_slug": None, "action": "await_approval", "status": "pending"},
                ],
            },
            {
                "name": "Document Review Flow",
                "description": "Document uploaded → extract content → summarize → create memory item",
                "status": "draft",
                "current_step": 0,
                "steps": [
                    {"name": "Upload", "agent_slug": None, "action": "receive_document", "status": "pending"},
                    {"name": "Extract", "agent_slug": "thinklog", "action": "extract_content", "status": "pending"},
                    {"name": "Summarize", "agent_slug": "thinklog", "action": "generate_summary", "status": "pending"},
                    {"name": "Store", "agent_slug": "thinklog", "action": "save_to_memory", "status": "pending"},
                ],
            },
        ]
        for wf in workflow_data:
            db.add(Workflow(
                id=uid(),
                name=wf["name"],
                description=wf["description"],
                status=wf["status"],
                steps=wf["steps"],
                current_step=wf["current_step"],
                project_id=proj_ids[0],
                created_by=demo_user_id,
            ))

        await db.commit()
        print("Seed complete!")
        print(f"  Demo user: demo@aidash.com / demo123")
        print(f"  Agents: Asita, Thinklog, Intelflow")
        print(f"  Projects: {len(projects)}")
        print(f"  Signals: {len(signal_data)}")
        print(f"  Tasks: {len(task_data)}")
        print(f"  Memories: {len(memory_data)}")
        print(f"  Approvals: {len(approval_data)}")


if __name__ == "__main__":
    asyncio.run(seed())
