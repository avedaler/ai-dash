import fs from "fs/promises";
import path from "path";

const CONFIG_PATH = path.join(process.cwd(), ".vault-config.json");

const VAULT_FOLDERS = [
  "00_AI_Starter_Pack",
  "01_Inbox",
  "02_Projects",
  "03_Ideas",
  "04_Decisions",
  "05_Prompts",
  "06_Reviews",
  "07_Personal_OS",
  "99_Archive",
];

export async function getVaultPath(): Promise<string> {
  try {
    const raw = await fs.readFile(CONFIG_PATH, "utf-8");
    const config = JSON.parse(raw);
    if (config.vaultPath) return config.vaultPath;
  } catch {
    // no config yet
  }
  const fallback = path.join(
    process.env.HOME || process.env.USERPROFILE || ".",
    "mind-os-vault"
  );
  return fallback;
}

export async function setVaultPath(vaultPath: string): Promise<void> {
  await fs.writeFile(CONFIG_PATH, JSON.stringify({ vaultPath }, null, 2));
}

export async function initVault(vaultPath: string): Promise<string[]> {
  const created: string[] = [];
  for (const folder of VAULT_FOLDERS) {
    const fullPath = path.join(vaultPath, folder);
    try {
      await fs.access(fullPath);
    } catch {
      await fs.mkdir(fullPath, { recursive: true });
      created.push(folder);
    }
  }
  return created;
}

function sanitizeFilename(name: string): string {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 200);
}

function resolveSafePath(vaultPath: string, relativePath: string): string {
  const resolved = path.resolve(vaultPath, relativePath);
  if (!resolved.startsWith(path.resolve(vaultPath))) {
    throw new Error("Path traversal detected");
  }
  return resolved;
}

export async function readFile(relativePath: string): Promise<string> {
  const vaultPath = await getVaultPath();
  const fullPath = resolveSafePath(vaultPath, relativePath);
  return fs.readFile(fullPath, "utf-8");
}

export async function writeFile(
  relativePath: string,
  content: string
): Promise<void> {
  const vaultPath = await getVaultPath();
  const fullPath = resolveSafePath(vaultPath, relativePath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, content, "utf-8");
}

export async function appendToFile(
  relativePath: string,
  content: string
): Promise<void> {
  const vaultPath = await getVaultPath();
  const fullPath = resolveSafePath(vaultPath, relativePath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  try {
    await fs.access(fullPath);
    await fs.appendFile(fullPath, "\n" + content, "utf-8");
  } catch {
    await fs.writeFile(fullPath, content, "utf-8");
  }
}

export async function listFiles(
  relativeDir: string
): Promise<{ name: string; path: string; isDir: boolean }[]> {
  const vaultPath = await getVaultPath();
  const fullPath = resolveSafePath(vaultPath, relativeDir);
  try {
    const entries = await fs.readdir(fullPath, { withFileTypes: true });
    return entries
      .filter((e) => !e.name.startsWith("."))
      .map((e) => ({
        name: e.name,
        path: path.join(relativeDir, e.name),
        isDir: e.isDirectory(),
      }));
  } catch {
    return [];
  }
}

export async function deleteFile(relativePath: string): Promise<void> {
  const vaultPath = await getVaultPath();
  const fullPath = resolveSafePath(vaultPath, relativePath);
  await fs.unlink(fullPath);
}

// --- Markdown helpers ---

export interface MarkdownDoc {
  frontmatter: Record<string, string>;
  body: string;
}

export function parseMarkdown(raw: string): MarkdownDoc {
  const fmMatch = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!fmMatch) {
    return { frontmatter: {}, body: raw };
  }
  const frontmatter: Record<string, string> = {};
  for (const line of fmMatch[1].split("\n")) {
    const idx = line.indexOf(":");
    if (idx > 0) {
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 1).trim();
      frontmatter[key] = val;
    }
  }
  return { frontmatter, body: fmMatch[2] };
}

export function toMarkdown(
  frontmatter: Record<string, string>,
  body: string
): string {
  const fmLines = Object.entries(frontmatter)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
  return `---\n${fmLines}\n---\n\n${body}\n`;
}

export function toSafeFilename(title: string): string {
  return sanitizeFilename(title.replace(/\s+/g, "_")) + ".md";
}

export function timestampNow(): string {
  return new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
}
