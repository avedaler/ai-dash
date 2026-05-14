import type { AIConfig } from "./ai-config";

export interface ChatMsg {
  role: "user" | "assistant" | "system";
  content: string;
}

export async function chatCompletion(
  config: AIConfig,
  messages: ChatMsg[]
): Promise<string> {
  const model = config.model;

  if (model.startsWith("claude")) {
    return anthropicChat(config, messages);
  }
  return openaiChat(config, messages);
}

async function openaiChat(config: AIConfig, messages: ChatMsg[]): Promise<string> {
  if (!config.openaiKey) throw new Error("OpenAI API key not configured");

  const baseUrl = config.openaiBaseUrl || "https://api.openai.com/v1";

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.openaiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature: 0.7,
      max_tokens: 2048,
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const errMsg = body.error?.message || "";
    if (errMsg.includes("not a chat model") || errMsg.includes("v1/completions")) {
      return openaiResponses(config, messages, baseUrl);
    }
    throw new Error(errMsg || `OpenAI API error: ${res.status}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || "";
}

async function openaiResponses(config: AIConfig, messages: ChatMsg[], baseUrl: string): Promise<string> {
  const input = messages.map((m) => ({
    role: m.role === "system" ? "developer" as const : m.role,
    content: m.content,
  }));

  const res = await fetch(`${baseUrl}/responses`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.openaiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      input,
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error?.message || `OpenAI Responses API error: ${res.status}`);
  }

  const data = await res.json();
  const textItems = data.output?.filter((o: { type: string }) => o.type === "message") || [];
  if (textItems.length > 0) {
    const content = textItems[0].content || [];
    const textParts = content.filter((c: { type: string }) => c.type === "output_text");
    if (textParts.length > 0) return textParts[0].text || "";
  }
  return data.output_text || "";
}

async function anthropicChat(config: AIConfig, messages: ChatMsg[]): Promise<string> {
  if (!config.anthropicKey) throw new Error("Anthropic API key not configured");

  const systemMsg = messages.find((m) => m.role === "system");
  const chatMsgs = messages.filter((m) => m.role !== "system");

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": config.anthropicKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 2048,
      system: systemMsg?.content || "",
      messages: chatMsgs.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error?.message || `Anthropic API error: ${res.status}`);
  }

  const data = await res.json();
  return data.content?.[0]?.text || "";
}

export function parseActionBlock(response: string): {
  text: string;
  action: { action: string; data: Record<string, unknown> } | null;
} {
  const actionMatch = response.match(/```mindos-action\n([\s\S]*?)```/);
  if (!actionMatch) {
    return { text: response, action: null };
  }

  const text = response.replace(/```mindos-action\n[\s\S]*?```/, "").trim();
  try {
    const action = JSON.parse(actionMatch[1].trim());
    return { text, action };
  } catch {
    return { text: response, action: null };
  }
}
