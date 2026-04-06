"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Bot,
  ArrowLeft,
  MessageSquare,
  Wrench,
  TrendingUp,
  Radio,
  Info,
  ExternalLink,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Badge from "@/components/ui/Badge";
import PredictionsPanel from "@/components/predictions/PredictionsPanel";
import { api } from "@/lib/api";
import type { Agent, Signal } from "@/types";
import EmptyState from "@/components/ui/EmptyState";

const STATUS_DOT: Record<string, string> = {
  active: "bg-emerald-500",
  idle: "bg-zinc-500",
  error: "bg-red-500",
  disabled: "bg-zinc-600",
};

const STATUS_VARIANT: Record<string, string> = {
  active: "success",
  idle: "default",
  error: "danger",
  disabled: "default",
};

const URGENCY_DOT: Record<string, string> = {
  critical: "bg-red-500",
  high: "bg-amber-500",
  medium: "bg-blue-500",
  low: "bg-zinc-500",
};

const TYPE_COLORS: Record<string, string> = {
  market: "info",
  competitor: "warning",
  internal: "default",
  news: "accent",
  risk: "danger",
  opportunity: "success",
};

type Tab = "overview" | "predictions" | "signals";

// Agents that have the predictions capability
const PREDICTION_AGENTS = ["intelflow"];

export default function AgentDetailPage() {
  const params = useParams();
  const slug = params.slug as string;
  const router = useRouter();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(true);

  const hasPredictions = PREDICTION_AGENTS.includes(slug);

  useEffect(() => {
    api.get<Agent[]>("/api/agents").then((agents) => {
      const found = agents.find((a) => a.slug === slug);
      setAgent(found || null);
      setLoading(false);

      // Default to predictions tab for IntelFlow
      if (found && PREDICTION_AGENTS.includes(found.slug)) {
        setTab("predictions");
      }
    });
    api.get<{ items: Signal[] }>("/api/signals?per_page=20").then((r) => setSignals(r.items));
  }, [slug]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-sm text-muted">Loading...</p>
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <p className="text-sm text-muted mb-4">Agent not found</p>
        <button
          onClick={() => router.push("/agents")}
          className="flex items-center gap-1.5 text-xs text-accent hover:text-accent/80"
        >
          <ArrowLeft size={12} />
          Back to agents
        </button>
      </div>
    );
  }

  const tabs: { key: Tab; label: string; icon: React.ElementType }[] = [
    { key: "overview", label: "Overview", icon: Info },
    ...(hasPredictions
      ? [{ key: "predictions" as Tab, label: "Predictions", icon: TrendingUp }]
      : []),
    { key: "signals", label: "Signals", icon: Radio },
  ];

  return (
    <div>
      {/* Back link */}
      <button
        onClick={() => router.push("/agents")}
        className="flex items-center gap-1.5 text-xs text-muted hover:text-foreground mb-4 transition-colors"
      >
        <ArrowLeft size={12} />
        All Agents
      </button>

      {/* Agent header */}
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15">
            <Bot size={24} className="text-accent" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold">{agent.name}</h1>
              <div className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[agent.status]}`} />
              <Badge
                variant={
                  STATUS_VARIANT[agent.status] as "success" | "default" | "danger"
                }
              >
                {agent.status}
              </Badge>
            </div>
            <p className="text-sm text-muted mt-0.5">
              @{agent.slug} &middot; {agent.role}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasPredictions && (
            <a
              href="/intelflow"
              target="_blank"
              className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover transition-colors"
            >
              <ExternalLink size={12} />
              Open IntelFlow
            </a>
          )}
          <button
            onClick={() => router.push(`/chat?agent=${agent.slug}`)}
            className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent/80"
          >
            <MessageSquare size={12} />
            Chat
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-0 border-b border-border mb-6">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              tab === t.key
                ? "border-accent text-accent"
                : "border-transparent text-muted hover:text-foreground"
            }`}
          >
            <t.icon size={14} />
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-border bg-surface p-5">
              <label className="text-xs text-muted">Description</label>
              <p className="text-sm mt-1.5">
                {agent.description || "No description provided."}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-surface p-5">
              <label className="text-xs text-muted">
                Tools ({agent.tools?.length || 0})
              </label>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {agent.tools && agent.tools.length > 0 ? (
                  agent.tools.map((tool, i) => (
                    <span
                      key={i}
                      className="flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs text-muted"
                    >
                      <Wrench size={10} />
                      {typeof tool === "string" ? tool : JSON.stringify(tool)}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-muted">No tools configured</span>
                )}
              </div>
            </div>
          </div>

          {agent.config && Object.keys(agent.config).length > 0 && (
            <div className="rounded-lg border border-border bg-surface p-5">
              <label className="text-xs text-muted">Configuration</label>
              <pre className="mt-2 text-xs text-muted bg-background rounded-md p-3 overflow-auto">
                {JSON.stringify(agent.config, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {tab === "predictions" && hasPredictions && (
        <PredictionsPanel agentId={agent.id} />
      )}

      {tab === "signals" && (
        <div className="space-y-2">
          {signals.map((s) => (
            <div
              key={s.id}
              className={`rounded-lg border border-border bg-surface p-4 ${
                s.read ? "opacity-60" : ""
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${URGENCY_DOT[s.urgency]}`}
                />
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-medium">{s.title}</h3>
                  <p className="text-xs text-muted mt-1 line-clamp-2">
                    {s.summary}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge
                      variant={
                        TYPE_COLORS[s.type] as
                          | "info"
                          | "warning"
                          | "default"
                          | "accent"
                          | "danger"
                          | "success"
                      }
                    >
                      {s.type}
                    </Badge>
                    <Badge
                      variant={
                        s.urgency === "critical"
                          ? "danger"
                          : s.urgency === "high"
                            ? "warning"
                            : "default"
                      }
                    >
                      {s.urgency}
                    </Badge>
                    <span className="text-xs text-muted ml-auto">{s.source}</span>
                    <span className="text-xs text-muted">
                      {new Date(s.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {signals.length === 0 && (
            <EmptyState
              icon={Radio}
              title="No signals"
              description="Signals will appear here once monitoring is active."
            />
          )}
        </div>
      )}
    </div>
  );
}
