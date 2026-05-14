import { NextRequest, NextResponse } from "next/server";
import { getAIConfig, setAIConfig, maskKey } from "@/lib/ai-config";

export async function GET() {
  const config = await getAIConfig();
  return NextResponse.json({
    openaiKey: maskKey(config.openaiKey),
    openaiBaseUrl: config.openaiBaseUrl,
    anthropicKey: maskKey(config.anthropicKey),
    model: config.model,
    hasOpenai: !!config.openaiKey,
    hasAnthropic: !!config.anthropicKey,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const update: Record<string, string> = {};

    if (typeof body.openaiKey === "string" && !body.openaiKey.includes("...")) {
      update.openaiKey = body.openaiKey;
    }
    if (typeof body.openaiBaseUrl === "string") {
      update.openaiBaseUrl = body.openaiBaseUrl;
    }
    if (typeof body.anthropicKey === "string" && !body.anthropicKey.includes("...")) {
      update.anthropicKey = body.anthropicKey;
    }
    if (typeof body.model === "string") {
      update.model = body.model;
    }

    const config = await setAIConfig(update);
    return NextResponse.json({
      openaiKey: maskKey(config.openaiKey),
      openaiBaseUrl: config.openaiBaseUrl,
      anthropicKey: maskKey(config.anthropicKey),
      model: config.model,
      hasOpenai: !!config.openaiKey,
      hasAnthropic: !!config.anthropicKey,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
