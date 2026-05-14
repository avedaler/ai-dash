async function vaultFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Vault API error: ${res.status}`);
  }
  return res.json();
}

export const vault = {
  getConfig: () =>
    vaultFetch<{ vaultPath: string }>("/api/vault/config"),

  setConfig: (vaultPath: string) =>
    vaultFetch<{ vaultPath: string; created: string[] }>("/api/vault/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vaultPath }),
    }),

  init: () =>
    vaultFetch<{ vaultPath: string; created: string[] }>("/api/vault/init", {
      method: "POST",
    }),

  read: (path: string) =>
    vaultFetch<{ raw: string; frontmatter: Record<string, string>; body: string }>(
      `/api/vault/read?path=${encodeURIComponent(path)}`
    ),

  write: (path: string, content: string, append = false) =>
    vaultFetch<{ ok: boolean; path: string }>("/api/vault/write", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path, content, append }),
    }),

  list: (dir: string) =>
    vaultFetch<{ entries: { name: string; path: string; isDir: boolean }[] }>(
      `/api/vault/list?dir=${encodeURIComponent(dir)}`
    ),
};

// --- Markdown formatting helpers ---

export function formatCapture(content: string, type: string): string {
  const now = new Date().toISOString();
  return `\n## [${type.toUpperCase()}] ${now.slice(0, 16).replace("T", " ")}\n\n${content}\n`;
}

export function formatIdeaDoc(title: string, description: string, status: string, tags: string[], source: string | null): string {
  const lines = [
    "---",
    `title: ${title}`,
    `status: ${status}`,
    `tags: ${tags.join(", ")}`,
    source ? `source: ${source}` : null,
    `created: ${new Date().toISOString()}`,
    "---",
    "",
    description,
    "",
  ];
  return lines.filter((l) => l !== null).join("\n");
}

export function formatDecisionEntry(title: string, context: string, outcome: string, status: string, tags: string[]): string {
  const now = new Date().toISOString().slice(0, 16).replace("T", " ");
  return [
    `\n## ${title}`,
    "",
    `**Status:** ${status}`,
    `**Date:** ${now}`,
    tags.length ? `**Tags:** ${tags.join(", ")}` : null,
    "",
    "### Context",
    "",
    context,
    "",
    outcome ? "### Outcome\n\n" + outcome + "\n" : null,
    "---",
    "",
  ].filter((l) => l !== null).join("\n");
}

export function formatProjectDoc(name: string, description: string, status: string, progress: number): string {
  return [
    "---",
    `title: ${name}`,
    `status: ${status}`,
    `progress: ${progress}`,
    `created: ${new Date().toISOString()}`,
    "---",
    "",
    description,
    "",
  ].join("\n");
}

export function formatReviewDoc(
  weekStart: string,
  wins: string[],
  challenges: string[],
  lessons: string[],
  focus: string[],
  moodAvg: number,
  energyAvg: number
): string {
  const section = (title: string, items: string[]) =>
    items.length ? `## ${title}\n\n${items.map((i) => `- ${i}`).join("\n")}\n` : "";

  return [
    "---",
    `week: ${weekStart}`,
    `mood_avg: ${moodAvg.toFixed(1)}`,
    `energy_avg: ${energyAvg.toFixed(1)}`,
    `created: ${new Date().toISOString()}`,
    "---",
    "",
    `# Weekly Review — ${weekStart}`,
    "",
    section("Wins", wins),
    section("Challenges", challenges),
    section("Lessons", lessons),
    section("Next Week Focus", focus),
  ].join("\n");
}
