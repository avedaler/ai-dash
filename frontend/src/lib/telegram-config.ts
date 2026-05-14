import fs from "fs/promises";
import path from "path";

const CONFIG_PATH = path.join(process.cwd(), ".telegram-config.json");

export interface TelegramConfig {
  botToken: string;
  chatId: string;
  lastUpdateId: number;
  enabled: boolean;
}

const DEFAULTS: TelegramConfig = {
  botToken: "",
  chatId: "",
  lastUpdateId: 0,
  enabled: false,
};

export async function getTelegramConfig(): Promise<TelegramConfig> {
  try {
    const raw = await fs.readFile(CONFIG_PATH, "utf-8");
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULTS;
  }
}

export async function setTelegramConfig(partial: Partial<TelegramConfig>): Promise<TelegramConfig> {
  const current = await getTelegramConfig();
  const merged = { ...current, ...partial };
  await fs.writeFile(CONFIG_PATH, JSON.stringify(merged, null, 2));
  return merged;
}
