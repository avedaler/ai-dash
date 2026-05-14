import { NextRequest, NextResponse } from "next/server";
import { getAIConfig } from "@/lib/ai-config";
import { chatCompletion, parseActionBlock } from "@/lib/ai-provider";
import type { ChatMsg } from "@/lib/ai-provider";
import { buildSystemPrompt } from "@/lib/ai-system-prompt";
import { listFiles, readFile, appendToFile, writeFile } from "@/lib/vault";

async function getVaultContext(): Promise<string> {
  const sections: string[] = [];
  try {
    const projects = await listFiles("02_Projects");
    const mdFiles = projects.filter((f) => f.name.endsWith(".md"));
    if (mdFiles.length > 0) {
      const names = mdFiles.map((f) => f.name.replace(".md", "").replace(/_/g, " "));
      sections.push(`Active projects: ${names.join(", ")}`);
    }
  } catch { /* no projects */ }

  try {
    const ideas = await listFiles("03_Ideas");
    const mdFiles = ideas.filter((f) => f.name.endsWith(".md"));
    if (mdFiles.length > 0) {
      sections.push(`Ideas in vault: ${mdFiles.length}`);
    }
  } catch { /* no ideas */ }

  try {
    const raw = await readFile("01_Inbox/Raw_Thoughts.md");
    const lines = raw.split("\n").filter((l) => l.startsWith("## ["));
    if (lines.length > 0) {
      sections.push(`Recent captures: ${lines.length} entries`);
      const last3 = lines.slice(-3).map((l) => l.replace(/^## \[.*?\] /, "").trim());
      sections.push(`Latest: ${last3.join("; ")}`);
    }
  } catch { /* no inbox */ }

  try {
    const reviews = await listFiles("06_Reviews");
    const mdFiles = reviews.filter((f) => f.name.endsWith(".md"));
    if (mdFiles.length > 0) {
      sections.push(`Weekly reviews: ${mdFiles.length}`);
    }
  } catch { /* no reviews */ }

  return sections.join("\n");
}

async function executeAction(action: { action: string; data: Record<string, unknown> }): Promise<string | null> {
  try {
    switch (action.action) {
      case "save_idea": {
        const d = action.data as { title: string; description: string; status: string; tags: string[]; source: string };
        const filename = (d.title || "untitled").replace(/[^a-zA-Z0-9_\- ]/g, "").replace(/\s+/g, "_");
        const md = [
          "---",
          `title: ${d.title}`,
          `status: ${d.status || "raw"}`,
          `tags: ${(d.tags || []).join(", ")}`,
          `source: ${d.source || "AI Chat"}`,
          `created: ${new Date().toISOString()}`,
          "---",
          "",
          d.description || "",
          "",
        ].join("\n");
        await writeFile(`03_Ideas/${filename}.md`, md);
        return `Saved idea "${d.title}" to vault`;
      }

      case "save_decision": {
        const d = action.data as { title: string; context: string; outcome: string; status: string; tags: string[] };
        const now = new Date().toISOString().slice(0, 16).replace("T", " ");
        const md = [
          `\n## ${d.title}`,
          "",
          `**Status:** ${d.status || "pending"}`,
          `**Date:** ${now}`,
          (d.tags || []).length ? `**Tags:** ${d.tags.join(", ")}` : null,
          "",
          "### Context",
          "",
          d.context || "",
          "",
          d.outcome ? `### Outcome\n\n${d.outcome}\n` : null,
          "---",
          "",
        ].filter((l) => l !== null).join("\n");
        await appendToFile("04_Decisions/Decision_Log.md", md);
        return `Saved decision "${d.title}" to Decision Log`;
      }

      case "save_capture": {
        const d = action.data as { content: string; type: string };
        const now = new Date().toISOString().slice(0, 16).replace("T", " ");
        const md = `\n## [${(d.type || "note").toUpperCase()}] ${now}\n\n${d.content}\n`;
        await appendToFile("01_Inbox/Raw_Thoughts.md", md);
        return `Saved ${d.type || "note"} to Inbox`;
      }

      case "create_project": {
        const d = action.data as { name: string; description: string; status: string; progress: number };
        const filename = (d.name || "untitled").replace(/[^a-zA-Z0-9_\- ]/g, "").replace(/\s+/g, "_");
        const md = [
          "---",
          `title: ${d.name}`,
          `status: ${d.status || "active"}`,
          `progress: ${d.progress || 0}`,
          `created: ${new Date().toISOString()}`,
          "---",
          "",
          d.description || "",
          "",
        ].join("\n");
        await writeFile(`02_Projects/${filename}.md`, md);
        return `Created project "${d.name}"`;
      }

      case "save_review": {
        const d = action.data as {
          week_start: string; wins: string[]; challenges: string[];
          lessons: string[]; next_week_focus: string[];
        };
        const section = (title: string, items: string[]) =>
          items?.length ? `## ${title}\n\n${items.map((i) => `- ${i}`).join("\n")}\n` : "";
        const md = [
          "---",
          `week: ${d.week_start}`,
          `created: ${new Date().toISOString()}`,
          "---",
          "",
          `# Weekly Review — ${d.week_start}`,
          "",
          section("Wins", d.wins || []),
          section("Challenges", d.challenges || []),
          section("Lessons", d.lessons || []),
          section("Next Week Focus", d.next_week_focus || []),
        ].join("\n");
        await writeFile(`06_Reviews/Week_${d.week_start}.md`, md);
        return `Saved weekly review for ${d.week_start}`;
      }

      default:
        return null;
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return `Action failed: ${msg}`;
  }
}

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json() as { messages: { role: string; content: string }[] };

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "messages array required" }, { status: 400 });
    }

    const config = await getAIConfig();
    if (!config.openaiKey && !config.anthropicKey) {
      return NextResponse.json({
        error: "No API key configured. Go to Settings to add your OpenAI or Anthropic key.",
      }, { status: 400 });
    }

    const isClaudeModel = config.model.startsWith("claude");
    if (isClaudeModel && !config.anthropicKey) {
      return NextResponse.json({
        error: "Anthropic API key required for Claude models. Add it in Settings.",
      }, { status: 400 });
    }
    if (!isClaudeModel && !config.openaiKey) {
      return NextResponse.json({
        error: "OpenAI API key required for GPT models. Add it in Settings.",
      }, { status: 400 });
    }

    const vaultContext = await getVaultContext();
    const systemPrompt = buildSystemPrompt(vaultContext);

    const aiMessages: ChatMsg[] = [
      { role: "system", content: systemPrompt },
      ...messages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    ];

    const response = await chatCompletion(config, aiMessages);
    const { text, action } = parseActionBlock(response);

    let vaultResult: string | null = null;
    if (action) {
      vaultResult = await executeAction(action);
    }

    return NextResponse.json({
      content: text,
      action: action ? { ...action, result: vaultResult } : null,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
