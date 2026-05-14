import { NextRequest, NextResponse } from "next/server";
import { triageCapture } from "@/lib/capture-triage";
import { appendToFile } from "@/lib/vault";

export async function POST(req: NextRequest) {
  try {
    const { text } = await req.json();
    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "text required" }, { status: 400 });
    }

    const result = await triageCapture(text);

    // Save to inbox (unless the triage already saved it as a task)
    if (result.type !== "task" || !result.action?.create_task) {
      const now = new Date().toISOString().slice(0, 16).replace("T", " ");
      const captureMd = `\n## [${result.type.toUpperCase()}] ${now}\n\n${result.content}\n`;
      await appendToFile("01_Inbox/Raw_Thoughts.md", captureMd);
    }

    return NextResponse.json({
      type: result.type,
      title: result.title,
      content: result.content,
      action: result.action,
      actionResult: result.actionResult,
      confidence: result.confidence,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Analysis failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
