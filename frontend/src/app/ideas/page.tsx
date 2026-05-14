"use client";

import { useEffect, useState } from "react";
import { Lightbulb, Plus, FolderOpen, Save, Loader2 } from "lucide-react";
import Badge from "@/components/ui/Badge";
import type { Idea } from "@/types";
import { useToast } from "@/components/ui/Toast";
import { vault, formatIdeaDoc } from "@/lib/vault-client";
import { useVaultSync } from "@/hooks/useVaultSync";

const STATUS_VARIANT: Record<string, "success" | "warning" | "info" | "default"> = {
  raw: "default",
  developing: "warning",
  ready: "success",
  archived: "info",
};

export default function IdeasPage() {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [filter, setFilter] = useState<"all" | Idea["status"]>("all");
  const [vaultReady, setVaultReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  const loadFromVault = async () => {
    setLoading(true);
    try {
      await vault.getConfig();
      setVaultReady(true);
      const { entries } = await vault.list("03_Ideas");
      const mdFiles = entries.filter((e) => e.name.endsWith(".md"));
      const loaded: Idea[] = [];
      for (const file of mdFiles) {
        try {
          const doc = await vault.read(file.path);
          loaded.push({
            id: file.path,
            title: doc.frontmatter.title || doc.body.match(/^# (.+)/m)?.[1] || file.name.replace(".md", "").replace(/_/g, " "),
            description: doc.body.replace(/^#+ .+\n*/gm, "").trim(),
            status: (doc.frontmatter.status as Idea["status"]) || "raw",
            tags: doc.frontmatter.tags ? doc.frontmatter.tags.split(",").map((t: string) => t.trim()).filter(Boolean) : [],
            source: doc.frontmatter.source || null,
            created_at: doc.frontmatter.created || new Date().toISOString(),
          });
        } catch { /* skip */ }
      }
      setIdeas(loaded);
    } catch {
      // vault not configured
    } finally {
      setLoading(false);
    }
  };

  useVaultSync(loadFromVault);
  useEffect(() => { loadFromVault(); }, []);

  const filtered = filter === "all" ? ideas : ideas.filter((i) => i.status === filter);

  const addIdea = () => {
    const idea: Idea = {
      id: crypto.randomUUID(),
      title: "New Idea",
      description: "Describe your idea...",
      status: "raw",
      tags: [],
      source: null,
      created_at: new Date().toISOString(),
    };
    setIdeas([idea, ...ideas]);
    if (vaultReady) saveToVault(idea);
    else toast.add("success", "Idea created");
  };

  const saveToVault = async (idea: Idea) => {
    try {
      const filename = idea.title.replace(/[^a-zA-Z0-9_\- ]/g, "").replace(/\s+/g, "_");
      const md = formatIdeaDoc(idea.title, idea.description, idea.status, idea.tags, idea.source);
      await vault.write(`03_Ideas/${filename}.md`, md);
      toast.add("success", `Saved "${idea.title}" to vault`);
    } catch {
      toast.add("error", "Failed to save — check vault in Settings");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold">Ideas</h1>
          <p className="text-sm text-muted mt-1">Capture and develop your ideas</p>
        </div>
        <div className="flex items-center gap-2">
          {vaultReady && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-400 mr-2">
              <FolderOpen size={12} />
              Vault
            </div>
          )}
          <button
            onClick={addIdea}
            className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <Plus size={14} />
            New Idea
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1">
        {(["all", "raw", "developing", "ready", "archived"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === s
                ? "bg-accent/15 text-accent"
                : "text-muted hover:bg-surface-hover hover:text-foreground"
            }`}
          >
            {s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="animate-spin text-muted" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {filtered.map((idea) => (
            <div key={idea.id} className="rounded-lg border border-border bg-surface p-4 hover:border-accent/30 transition-colors">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Lightbulb size={14} className="text-amber-400 shrink-0" />
                  <h3 className="text-sm font-medium">{idea.title}</h3>
                </div>
                <Badge variant={STATUS_VARIANT[idea.status] || "default"}>{idea.status}</Badge>
              </div>
              <p className="text-xs text-muted mb-3 line-clamp-2">{idea.description}</p>
              <div className="flex items-center gap-2 flex-wrap">
                {idea.tags.map((tag) => (
                  <span key={tag} className="rounded-md bg-surface-hover px-2 py-0.5 text-[10px] text-muted">
                    {tag}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between mt-3 pt-2 border-t border-border">
                {idea.source ? (
                  <p className="text-[10px] text-muted">Source: {idea.source}</p>
                ) : <span />}
                {vaultReady && (
                  <button
                    onClick={() => saveToVault(idea)}
                    className="flex items-center gap-1 text-[10px] text-muted hover:text-accent transition-colors"
                  >
                    <Save size={10} />
                    Save to vault
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <p className="text-sm text-muted text-center py-12">
          {vaultReady ? "No ideas yet. Create one or save via AI Chat." : "Set up your vault in Settings to see ideas."}
        </p>
      )}
    </div>
  );
}
