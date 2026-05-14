"use client";

import { useEffect, useState } from "react";
import { Scale, Plus, Clock, CheckCircle, AlertTriangle, FolderOpen, Save, Loader2 } from "lucide-react";
import Badge from "@/components/ui/Badge";
import type { Decision } from "@/types";
import { useToast } from "@/components/ui/Toast";
import { vault, formatDecisionEntry } from "@/lib/vault-client";
import { useVaultSync } from "@/hooks/useVaultSync";

const STATUS_CONFIG: Record<string, { variant: "warning" | "success" | "info" | "default"; icon: React.ElementType }> = {
  pending: { variant: "warning", icon: Clock },
  decided: { variant: "success", icon: CheckCircle },
  revisit: { variant: "info", icon: AlertTriangle },
};

function parseDecisionLog(raw: string): Decision[] {
  const sections = raw.split(/\n## /).filter(Boolean);
  const decisions: Decision[] = [];
  for (const section of sections) {
    const lines = section.split("\n");
    const title = lines[0]?.replace(/^#+\s*/, "").trim();
    if (!title) continue;

    let status = "pending";
    let context = "";
    let outcome = "";
    let tags: string[] = [];
    let date = "";
    let inContext = false;
    let inOutcome = false;

    for (const line of lines.slice(1)) {
      if (line.startsWith("**Status:**")) {
        status = line.replace("**Status:**", "").trim().toLowerCase();
        inContext = false;
        inOutcome = false;
      } else if (line.startsWith("**Date:**")) {
        date = line.replace("**Date:**", "").trim();
        inContext = false;
        inOutcome = false;
      } else if (line.startsWith("**Tags:**")) {
        tags = line.replace("**Tags:**", "").split(",").map((t) => t.trim()).filter(Boolean);
        inContext = false;
        inOutcome = false;
      } else if (line.startsWith("### Context")) {
        inContext = true;
        inOutcome = false;
      } else if (line.startsWith("### Outcome")) {
        inOutcome = true;
        inContext = false;
      } else if (line === "---") {
        inContext = false;
        inOutcome = false;
      } else if (inContext && line.trim()) {
        context += (context ? "\n" : "") + line.trim();
      } else if (inOutcome && line.trim()) {
        outcome += (outcome ? "\n" : "") + line.trim();
      }
    }

    decisions.push({
      id: crypto.randomUUID(),
      title,
      context,
      outcome,
      status: (status as Decision["status"]) || "pending",
      decided_at: status === "decided" && date ? new Date(date).toISOString() : null,
      tags,
      created_at: date ? new Date(date).toISOString() : new Date().toISOString(),
    });
  }
  return decisions;
}

export default function DecisionsPage() {
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [filter, setFilter] = useState<"all" | Decision["status"]>("all");
  const [vaultReady, setVaultReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  const loadFromVault = async () => {
    setLoading(true);
    try {
      await vault.getConfig();
      setVaultReady(true);
      const doc = await vault.read("04_Decisions/Decision_Log.md");
      const parsed = parseDecisionLog(doc.raw);
      setDecisions(parsed);
    } catch {
      // vault not configured or no decision log yet
    } finally {
      setLoading(false);
    }
  };

  useVaultSync(loadFromVault);
  useEffect(() => { loadFromVault(); }, []);

  const filtered = filter === "all" ? decisions : decisions.filter((d) => d.status === filter);

  const addDecision = () => {
    const d: Decision = {
      id: crypto.randomUUID(),
      title: "New Decision",
      context: "What's the context?",
      outcome: "",
      status: "pending",
      decided_at: null,
      tags: [],
      created_at: new Date().toISOString(),
    };
    setDecisions([d, ...decisions]);
    if (vaultReady) saveToVault(d);
    else toast.add("success", "Decision created");
  };

  const saveToVault = async (d: Decision) => {
    try {
      const md = formatDecisionEntry(d.title, d.context, d.outcome, d.status, d.tags);
      await vault.write("04_Decisions/Decision_Log.md", md, true);
      toast.add("success", `Saved "${d.title}" to Decision Log`);
    } catch {
      toast.add("error", "Failed to save — check vault in Settings");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold">Decision Log</h1>
          <p className="text-sm text-muted mt-1">Track decisions and their reasoning</p>
        </div>
        <div className="flex items-center gap-2">
          {vaultReady && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-400 mr-2">
              <FolderOpen size={12} />
              Vault
            </div>
          )}
          <button
            onClick={addDecision}
            className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <Plus size={14} />
            New Decision
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1">
        {(["all", "pending", "decided", "revisit"] as const).map((s) => (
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
        <div className="space-y-4">
          {filtered.map((d) => {
            const config = STATUS_CONFIG[d.status] || STATUS_CONFIG.pending;
            const StatusIcon = config.icon;
            return (
              <div key={d.id} className="rounded-lg border border-border bg-surface p-4 hover:border-accent/30 transition-colors">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Scale size={14} className="text-blue-400 shrink-0" />
                    <h3 className="text-sm font-medium">{d.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {vaultReady && (
                      <button
                        onClick={() => saveToVault(d)}
                        className="flex items-center gap-1 text-[10px] text-muted hover:text-accent transition-colors"
                      >
                        <Save size={10} />
                        Save
                      </button>
                    )}
                    <Badge variant={config.variant}>
                      <StatusIcon size={10} className="mr-1" />
                      {d.status}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-2 mt-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted font-semibold mb-0.5">Context</p>
                    <p className="text-xs text-muted">{d.context}</p>
                  </div>
                  {d.outcome && (
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted font-semibold mb-0.5">Outcome</p>
                      <p className="text-xs text-foreground">{d.outcome}</p>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 mt-3 flex-wrap">
                  {d.tags.map((tag) => (
                    <span key={tag} className="rounded-md bg-surface-hover px-2 py-0.5 text-[10px] text-muted">
                      {tag}
                    </span>
                  ))}
                  {d.decided_at && (
                    <span className="text-[10px] text-muted ml-auto">
                      Decided {new Date(d.decided_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <p className="text-sm text-muted text-center py-12">
          {vaultReady ? "No decisions yet. Create one or save via AI Chat." : "Set up your vault in Settings to see decisions."}
        </p>
      )}
    </div>
  );
}
