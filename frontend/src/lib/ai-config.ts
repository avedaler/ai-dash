import fs from "fs/promises";
import path from "path";

const CONFIG_PATH = path.join(process.cwd(), ".ai-config.json");

export interface AIConfig {
  openaiKey: string;
  openaiBaseUrl: string;
  anthropicKey: string;
  model: string;
}

const DEFAULTS: AIConfig = {
  openaiKey: "",
  openaiBaseUrl: "https://api.openai.com/v1",
  anthropicKey: "",
  model: "gpt-4o",
};

export async function getAIConfig(): Promise<AIConfig> {
  try {
    const raw = await fs.readFile(CONFIG_PATH, "utf-8");
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULTS;
  }
}

export async function setAIConfig(partial: Partial<AIConfig>): Promise<AIConfig> {
  const current = await getAIConfig();
  const merged = { ...current, ...partial };
  await fs.writeFile(CONFIG_PATH, JSON.stringify(merged, null, 2));
  return merged;
}

export function maskKey(key: string): string {
  if (!key || key.length < 8) return key ? "****" : "";
  return key.slice(0, 6) + "..." + key.slice(-4);
}
