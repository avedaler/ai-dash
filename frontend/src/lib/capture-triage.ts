import { getAIConfig } from "@/lib/ai-config";
import { chatCompletion } from "@/lib/ai-provider";
import { writeFile, appendToFile } from "@/lib/vault";

const TRIAGE_PROMPT = `You are a smart capture triage system for a personal knowledge OS. Analyze the user's input and classify it, then extract structured data.

The user may write in any language (English, Russian, etc.). Understand the intent regardless of language.

Respond with ONLY a JSON object (no markdown, no backticks) in this exact format:
{
  "type": "thought" | "task" | "idea" | "project" | "decision" | "note",
  "title": "short title (max 8 words)",
  "content": "the original text, cleaned up slightly if needed",
  "action": null | {
    "create_project": { "name": "...", "description": "...", "status": "active" },
    "create_idea": { "title": "...", "description": "...", "tags": ["..."] },
    "create_decision": { "title": "...", "context": "...", "status": "pending" },
    "create_task": { "project": "...", "task": "..." }
  },
  "confidence": 0.0-1.0
}

Rules:
- "thought" = general reflection, observation, stream of consciousness → action: null
- "task" = something to do, an action item, a reminder, an instruction like "add to tasks", "create task", "remind me" → set action.create_task
  - If the user mentions a specific project, set project to the project name
  - If no project mentioned, set project to null
- "idea" = a creative concept, business idea, feature idea → set action.create_idea
- "project" = a multi-step initiative, a build plan, something substantial → set action.create_project
- "decision" = a choice to make or record → set action.create_decision
- "note" = factual info to remember, a reference, a quote → action: null

Key phrases that indicate TASK (not thought):
- "нужно рассмотреть" / "need to review" → TASK
- "добавь в задачи" / "add to tasks" → TASK
- "создай проект" / "create project" → PROJECT
- "внеси в задачи" / "put in tasks" → TASK
- "напомни" / "remind me" → TASK
- "сделай" / "do this" → TASK

Only set ONE action field (the others should not exist).
If confidence < 0.5, default to type "thought" with null action.
Keep titles concise. Keep the original meaning intact.`;

export interface TriageResult {
  type: string;
  title: string;
  content: string;
  action: {
    create_project?: { name: string; description: string; status: string };
    create_idea?: { title: string; description: string; tags: string[] };
    create_decision?: { title: string; context: string; status: string };
    create_task?: { project: string | null; task: string };
  } | null;
  confidence: number;
}

export async function triageCapture(text: string): Promise<TriageResult & { actionResult: string | null }> {
  const config = await getAIConfig();

  if (!config.openaiKey && !config.anthropicKey) {
    return {
      type: "thought",
      title: text.slice(0, 50),
      content: text,
      action: null,
      confidence: 0,
      actionResult: null,
    };
  }

  let result: TriageResult;
  try {
    const response = await chatCompletion(config, [
      { role: "system", content: TRIAGE_PROMPT },
      { role: "user", content: text },
    ]);
    const cleaned = response.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    result = JSON.parse(cleaned);
  } catch {
    return {
      type: "thought",
      title: text.slice(0, 50),
      content: text,
      action: null,
      confidence: 0,
      actionResult: null,
    };
  }

  if (result.confidence < 0.5) {
    result.type = "thought";
    result.action = null;
  }

  const actionResult = await executeAction(result);
  return { ...result, actionResult };
}

export async function executeAction(result: TriageResult): Promise<string | null> {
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
        "## Tasks",
        "",
        "## Notes",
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

    if (result.action.create_task) {
      const t = result.action.create_task;
      if (t.project) {
        // Try to add task to existing project
        const filename = t.project.replace(/[^a-zA-Z0-9_\- ]/g, "").replace(/\s+/g, "_");
        const projectPath = `02_Projects/${filename}.md`;
        try {
          const { readFile } = await import("@/lib/vault");
          const existing = await readFile(projectPath);
          // Find ## Tasks section and append
          const taskLine = `- [ ] ${t.task}`;
          if (existing.includes("## Tasks")) {
            const updated = existing.replace(
              /## Tasks\n/,
              `## Tasks\n${taskLine}\n`
            );
            await writeFile(projectPath, updated);
            return `Added task to project "${t.project}": ${t.task}`;
          }
        } catch {
          // Project doesn't exist, fall through to inbox task
        }
      }
      // Save as task capture in inbox
      const now = new Date().toISOString().slice(0, 16).replace("T", " ");
      const md = `\n## [TASK] ${now}\n\n${t.task}\n`;
      await appendToFile("01_Inbox/Raw_Thoughts.md", md);
      return `Created task: ${t.task}`;
    }
  } catch (e: unknown) {
    return `Action failed: ${e instanceof Error ? e.message : "unknown error"}`;
  }

  return null;
}

export function saveCaptureToInbox(text: string, type: string, attachmentPath?: string): string {
  const now = new Date().toISOString().slice(0, 16).replace("T", " ");
  let entry = `\n## [${type.toUpperCase()}] ${now}\n\n${text}\n`;
  if (attachmentPath) {
    entry += `\n![attachment](${attachmentPath})\n`;
  }
  return entry;
}
