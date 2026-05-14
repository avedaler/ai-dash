import { NextResponse } from "next/server";
import { getAIConfig } from "@/lib/ai-config";

interface ModelEntry {
  id: string;
  name: string;
  provider: "openai" | "anthropic";
}

const ANTHROPIC_MODELS: ModelEntry[] = [
  { id: "claude-opus-4-6", name: "Claude Opus 4.6", provider: "anthropic" },
  { id: "claude-sonnet-4-6", name: "Claude Sonnet 4.6", provider: "anthropic" },
  { id: "claude-haiku-4-5-20251001", name: "Claude Haiku 4.5", provider: "anthropic" },
];

export async function GET() {
  const config = await getAIConfig();
  const models: ModelEntry[] = [];

  if (config.openaiKey) {
    try {
      const baseUrl = config.openaiBaseUrl || "https://api.openai.com/v1";
      const res = await fetch(`${baseUrl}/models`, {
        headers: { Authorization: `Bearer ${config.openaiKey}` },
      });
      if (res.ok) {
        const data = await res.json();
        const list: { id: string; owned_by?: string }[] = data.data || [];
        const EXCLUDE = [
          "instruct", "realtime", "audio", "transcribe", "tts",
          "image", "search", "codex", "translate", "whisper", "diarize",
        ];
        const chatModels = list
          .filter((m) => {
            const id = m.id.toLowerCase();
            const isChat =
              id.includes("gpt") ||
              id.includes("chatgpt") ||
              id.startsWith("o1") ||
              id.startsWith("o3") ||
              id.startsWith("o4") ||
              id.includes("deepseek") ||
              id.includes("mistral") ||
              id.includes("llama");
            if (!isChat) return false;
            return !EXCLUDE.some((ex) => id.includes(ex));
          })
          .sort((a, b) => a.id.localeCompare(b.id));

        for (const m of chatModels) {
          models.push({ id: m.id, name: m.id, provider: "openai" });
        }
      }
    } catch {
      // API unreachable — skip OpenAI models
    }
  }

  if (config.anthropicKey) {
    models.push(...ANTHROPIC_MODELS);
  }

  return NextResponse.json({ models, current: config.model });
}
