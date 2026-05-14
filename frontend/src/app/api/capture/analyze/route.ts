import { NextRequest, NextResponse } from "next/server";
import { getAIConfig } from "@/lib/ai-config";
import { chatCompletion } from "@/lib/ai-provider";
import { writeFile, appendToFile } from "@/lib/vault";

const TRIAGE_PROMPT = `You are a smart capture triage system for a personal knowledge OS. Analyze the user's input and classify it, then extract structured data.

Respond with ONLY a JSON object (no markdown, no backticks) in this exact format:
{
  "type": "thought" | "task" | "idea" | "project" | "decision" | "note",
  "title": "short title (max 8 words)",
  "content": "the original text, cleaned up slightly if needed",
  "action": null | {
    "create_project": { "name": "...", "description": "...", "status": "active" },
    "create_idea": { "title": "...", "description": "...", "tags": ["..."] },
    "create_decision": { "title": "...", "context": "...", "status": "pending" }
  },
  "confidence": 0.0-1.0
}

Rules:
- "thought" = general reflection, observation, stream of consciousness
- "task" = something to do, an action item, a reminder (keep as capture, type=task)
- "idea" = a creative concept, business idea, feature idea → also set action.create_idea
- "project" = a multi-step initiative, a build plan, something substantial → also set action.create_project
- "decision" = a choice to make or record → also set action.create_decision
- "note" = factual info to remember, a reference, a quote

Only set ONE action field (the others should not exist in the action object). Set action to null for thoughts, tasks, and notes.
If confidence < 0.6, default to type "thought" with null action.
Keep titles concise. Keep the original meaning intact.`;

interface TriageResult {
  type: string;
  title: string;
  content: string;
  action: {
    create_project?: { name: string; description: string; status: string };
    create_idea?: { title: string; description: string; tags: string[] };
    create_decision?: { title: string; context: string; status: string };
  } | null;
  confidence: number;
}

async function executeAction(result: TriageResult): Promise<string | null> {
  if (!result.action) return null;

  try {
    if (result.action.create_project) {
      const p = result.action.create_project;
      const filename = p.name.replace(/[^a-zA-Z0-9_\- ]/g, "").replace(/\s+/g, "_");
      const md = [
        "---",
        `title: ${p.name}`,
        `status: ${p.status || "active"}`,
        `progress: 0`,
        `created: ${new Date().toISOString()}`,
        "---",
        "",
        p.description || "",
        "",
      ].join("\n");
      await writeFile(`02_Projects/${filename}.md`, md);
      return `Created project "${p.name}"`;
    }

    if (result.action.create_idea) {
      const idea = result.action.create_idea;
      const filename = idea.title.replace(/[^a-zA-Z0-9_\- ]/g, "").replace(/\s+/g, "_");
      const md = [
        "---",
        `title: ${idea.title}`,
        `status: raw`,
        `tags: ${(idea.tags || []).join(", ")}`,
        `source: Smart Capture`,
        `created: ${new Date().toISOString()}`,
        "---",
        "",
        idea.description || "",
        "",
      ].join("\n");
      await writeFile(`03_Ideas/${filename}.md`, md);
      return `Created idea "${idea.title}"`;
    }

    if (result.action.create_decision) {
      const d = result.action.create_decision;
      const now = new Date().toISOString().slice(0, 16).replace("T", " ");
      const md = [
        `\n## ${d.title}`,
        "",
        `**Status:** ${d.status || "pending"}`,
        `**Date:** ${now}`,
        "",
        "### Context",
        "",
        d.context || "",
        "",
        "---",
        "",
      ].join("\n");
      await appendToFile("04_Decisions/Decision_Log.md", md);
      return `Logged decision "${d.title}"`;
    }
  } catch (e: unknown) {
    return `Action failed: ${e instanceof Error ? e.message : "unknown error"}`;
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    const { text } = await req.json();
    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "text required" }, { status: 400 });
    }

    const config = await getAIConfig();
    if (!config.openaiKey && !config.anthropicKey) {
      return NextResponse.json({
        type: "thought",
        title: text.slice(0, 50),
        content: text,
        action: null,
        actionResult: null,
      });
    }

    const response = await chatCompletion(config, [
      { role: "system", content: TRIAGE_PROMPT },
      { role: "user", content: text },
    ]);

    let result: TriageResult;
    try {
      const cleaned = response.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
      result = JSON.parse(cleaned);
    } catch {
      return NextResponse.json({
        type: "thought",
        title: text.slice(0, 50),
        content: text,
        action: null,
        actionResult: null,
      });
    }

    if (result.confidence < 0.6) {
      result.type = "thought";
      result.action = null;
    }

    const now = new Date().toISOString().slice(0, 16).replace("T", " ");
    const captureType = result.type === "project" || result.type === "idea" || result.type === "decision"
      ? result.type.toUpperCase()
      : result.type.toUpperCase();
    const captureMd = `\n## [${captureType}] ${now}\n\n${result.content}\n`;
    await appendToFile("01_Inbox/Raw_Thoughts.md", captureMd);

    const actionResult = await executeAction(result);

    return NextResponse.json({
      type: result.type,
      title: result.title,
      content: result.content,
      action: result.action,
      actionResult,
      confidence: result.confidence,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Analysis failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
