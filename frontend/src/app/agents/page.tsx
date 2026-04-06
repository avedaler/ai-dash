"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Wrench, Zap, MessageSquare, Eye, ArrowRight } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { api } from "@/lib/api";
import type { Agent } from "@/types";

const STATUS_VARIANT: Record<string, string> = {
  active: "success",
  idle: "default",
  error: "danger",
  disabled: "default",
};

const STATUS_DOT: Record<string, string> = {
  active: "bg-emerald-500",
  idle: "bg-zinc-500",
  error: "bg-red-500",
  disabled: "bg-zinc-600",
};

export default function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selected, setSelected] = useState<Agent | null>(null);
  const router = useRouter();

  useEffect(() => {
    api.get<Agent[]>("/api/agents").then(setAgents);
  }, []);

  return (
    <div>
      <PageHeader
        title="Agents"
        description="Your AI assistants and specialist modules"
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {agents.map((agent) => (
          <div
            key={agent.id}
            className="rounded-lg border border-border bg-surface p-5 hover:border-accent/30 transition-colors cursor-pointer"
            onClick={() => router.push(`/agents/${agent.slug}`)}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/15">
                  <Bot size={20} className="text-accent" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">{agent.name}</h3>
                  <p className="text-xs text-muted font-mono">@{agent.slug}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className={`h-2 w-2 rounded-full ${STATUS_DOT[agent.status]}`} />
                <Badge variant={STATUS_VARIANT[agent.status] as "success" | "default" | "danger"}>
                  {agent.status}
                </Badge>
              </div>
            </div>

            <p className="text-sm text-muted mb-3 font-medium">{agent.role}</p>
            <p className="text-xs text-muted mb-4 line-clamp-2">
              {agent.description}
            </p>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 text-xs text-muted">
                <Wrench size={12} />
                <span>{agent.tools?.length || 0} tools</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(`/chat?agent=${agent.slug}`);
                  }}
                  className="flex items-center gap-1.5 rounded-md bg-accent/15 px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent/25 transition-colors"
                >
                  <MessageSquare size={12} />
                  Chat
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    router.push(`/agents/${agent.slug}`);
                  }}
                  className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-muted hover:bg-surface-hover transition-colors"
                >
                  <ArrowRight size={12} />
                  View
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Agent Detail Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.name || "Agent"}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15">
                <Bot size={24} className="text-accent" />
              </div>
              <div>
                <p className="text-sm font-mono text-muted">@{selected.slug}</p>
                <div className="flex items-center gap-1.5 mt-1">
                  <div className={`h-2 w-2 rounded-full ${STATUS_DOT[selected.status]}`} />
                  <span className="text-xs text-muted capitalize">{selected.status}</span>
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs text-muted">Role</label>
              <p className="text-sm mt-0.5">{selected.role}</p>
            </div>

            <div>
              <label className="text-xs text-muted">Description</label>
              <p className="text-sm mt-0.5">{selected.description || "No description provided."}</p>
            </div>

            <div>
              <label className="text-xs text-muted">Tools ({selected.tools?.length || 0})</label>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {selected.tools && selected.tools.length > 0 ? (
                  selected.tools.map((tool, i) => (
                    <span
                      key={i}
                      className="rounded-md border border-border bg-background px-2 py-0.5 text-xs text-muted"
                    >
                      {typeof tool === "string" ? tool : JSON.stringify(tool)}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-muted">No tools configured</span>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSelected(null)}
                className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setSelected(null);
                  router.push(`/chat?agent=${selected.slug}`);
                }}
                className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover"
              >
                <MessageSquare size={12} />
                Chat with {selected.name}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
