"use client";

import { useEffect, useState } from "react";
import { Radio, Eye, EyeOff, Trash2 } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { Signal } from "@/types";

const TYPE_COLORS: Record<string, string> = {
  market: "info",
  competitor: "warning",
  internal: "default",
  news: "accent",
  risk: "danger",
  opportunity: "success",
};

const URGENCY_DOT: Record<string, string> = {
  critical: "bg-red-500",
  high: "bg-amber-500",
  medium: "bg-blue-500",
  low: "bg-zinc-500",
};

const TYPES = ["all", "market", "competitor", "internal", "news", "risk", "opportunity"];

export default function SignalsPage() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [selected, setSelected] = useState<Signal | null>(null);
  const toast = useToast();

  const load = () => {
    const params = typeFilter !== "all" ? `?type=${typeFilter}` : "";
    api.get<{ items: Signal[] }>(`/api/signals${params}`).then((r) => setSignals(r.items));
  };

  useEffect(() => { load(); }, [typeFilter]);

  const toggleRead = async (e: React.MouseEvent, signal: Signal) => {
    e.stopPropagation();
    await api.patch(`/api/signals/${signal.id}`, { read: !signal.read });
    setSignals((prev) =>
      prev.map((s) => (s.id === signal.id ? { ...s, read: !s.read } : s))
    );
    toast.add("info", signal.read ? "Marked as unread" : "Marked as read");
  };

  const deleteSignal = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await api.delete(`/api/signals/${id}`);
      setSignals((prev) => prev.filter((s) => s.id !== id));
      if (selected?.id === id) setSelected(null);
      toast.add("success", "Signal dismissed");
    } catch {
      toast.add("error", "Failed to delete signal");
    }
  };

  return (
    <div>
      <PageHeader
        title="Signals"
        description="Intelligence feed from Intelflow — strategic signals and market developments"
      />

      {/* Type filter pills */}
      <div className="flex flex-wrap gap-1.5 mb-5">
        {TYPES.map((t) => (
          <button
            key={t}
            onClick={() => setTypeFilter(t)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              typeFilter === t
                ? "bg-accent text-white"
                : "bg-surface border border-border text-muted hover:text-foreground hover:bg-surface-hover"
            }`}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Signals list */}
      <div className="space-y-2">
        {signals.map((signal) => (
          <div
            key={signal.id}
            onClick={() => setSelected(signal)}
            className={`rounded-lg border border-border bg-surface p-4 hover:border-accent/20 transition-colors cursor-pointer ${
              signal.read ? "opacity-60" : ""
            }`}
          >
            <div className="flex items-start gap-3">
              <div className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${URGENCY_DOT[signal.urgency]}`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-medium">{signal.title}</h3>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={(e) => toggleRead(e, signal)}
                      className="text-muted hover:text-foreground"
                      title={signal.read ? "Mark unread" : "Mark read"}
                    >
                      {signal.read ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                    <button
                      onClick={(e) => deleteSignal(e, signal.id)}
                      className="text-muted hover:text-red-400"
                      title="Dismiss signal"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-muted mt-1 line-clamp-2">
                  {signal.summary}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant={TYPE_COLORS[signal.type] as "info" | "warning" | "default" | "accent" | "danger" | "success"}>
                    {signal.type}
                  </Badge>
                  <Badge variant={signal.urgency === "critical" ? "danger" : signal.urgency === "high" ? "warning" : "default"}>
                    {signal.urgency}
                  </Badge>
                  <span className="text-xs text-muted ml-auto">
                    {signal.source}
                  </span>
                  <span className="text-xs text-muted">
                    {new Date(signal.created_at).toLocaleDateString()}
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
            description="Intelflow will surface strategic signals here once monitoring is active."
          />
        )}
      </div>

      {/* Signal Detail Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title || "Signal"}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className={`h-3 w-3 rounded-full ${URGENCY_DOT[selected.urgency]}`} />
              <Badge variant={TYPE_COLORS[selected.type] as "info" | "warning" | "default" | "accent" | "danger" | "success"}>
                {selected.type}
              </Badge>
              <Badge variant={selected.urgency === "critical" ? "danger" : selected.urgency === "high" ? "warning" : "default"}>
                {selected.urgency}
              </Badge>
            </div>

            <div>
              <label className="text-xs text-muted">Summary</label>
              <p className="text-sm mt-0.5">{selected.summary || "No summary available."}</p>
            </div>

            <div className="flex gap-6">
              <div>
                <label className="text-xs text-muted">Source</label>
                <p className="text-sm mt-0.5">{selected.source || "Unknown"}</p>
              </div>
              <div>
                <label className="text-xs text-muted">Date</label>
                <p className="text-sm mt-0.5">{new Date(selected.created_at).toLocaleString()}</p>
              </div>
              <div>
                <label className="text-xs text-muted">Status</label>
                <p className="text-sm mt-0.5">{selected.read ? "Read" : "Unread"}</p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={(e) => { toggleRead(e, selected); setSelected({ ...selected, read: !selected.read }); }}
                className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover"
              >
                {selected.read ? <Eye size={12} /> : <EyeOff size={12} />}
                {selected.read ? "Mark Unread" : "Mark Read"}
              </button>
              <button
                onClick={(e) => { deleteSignal(e, selected.id); }}
                className="flex items-center gap-1.5 rounded-md bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/25"
              >
                <Trash2 size={12} />
                Dismiss
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
