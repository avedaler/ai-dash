"use client";

import { useEffect, useState } from "react";
import { Brain, FileText, Search, Lightbulb, BookOpen, ScrollText, Archive, Plus, Trash2 } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { MemoryItem } from "@/types";

const TYPE_ICON: Record<string, React.ReactNode> = {
  note: <FileText size={14} />,
  insight: <Lightbulb size={14} />,
  decision: <BookOpen size={14} />,
  reference: <ScrollText size={14} />,
  log: <Archive size={14} />,
};

const TYPE_VARIANT: Record<string, string> = {
  note: "default",
  insight: "accent",
  decision: "success",
  reference: "info",
  log: "default",
};

const MEMORY_TYPES = ["note", "insight", "decision", "reference", "log"];

export default function MemoryPage() {
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<MemoryItem | null>(null);
  const [form, setForm] = useState({ type: "note", title: "", content: "", tags: "" });
  const toast = useToast();

  const load = () => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (typeFilter !== "all") params.set("type", typeFilter);
    const qs = params.toString();
    api.get<MemoryItem[]>(`/api/memory${qs ? `?${qs}` : ""}`).then(setItems);
  };

  useEffect(() => { load(); }, [search, typeFilter]);

  const createMemory = async () => {
    if (!form.title.trim()) return;
    try {
      await api.post("/api/memory", {
        type: form.type,
        title: form.title,
        content: form.content,
        tags: form.tags ? form.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
      });
      toast.add("success", "Memory item created");
      setShowCreate(false);
      setForm({ type: "note", title: "", content: "", tags: "" });
      load();
    } catch {
      toast.add("error", "Failed to create memory item");
    }
  };

  const deleteMemory = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await api.delete(`/api/memory/${id}`);
      setItems((prev) => prev.filter((i) => i.id !== id));
      if (selected?.id === id) setSelected(null);
      toast.add("success", "Memory item deleted");
    } catch {
      toast.add("error", "Failed to delete memory item");
    }
  };

  return (
    <div>
      <PageHeader
        title="Memory"
        description="Knowledge hub — notes, insights, decisions, and captured information"
        actions={
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <Plus size={14} />
            Add Memory
          </button>
        }
      />

      {/* Search and filters */}
      <div className="flex items-center gap-3 mb-5">
        <div className="relative flex-1 max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search memory..."
            className="w-full rounded-md border border-border bg-background pl-9 pr-3 py-2 text-sm placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-md border border-border bg-background px-3 py-2 text-sm text-muted focus:border-accent"
        >
          <option value="all">All types</option>
          <option value="note">Notes</option>
          <option value="insight">Insights</option>
          <option value="decision">Decisions</option>
          <option value="reference">References</option>
          <option value="log">Logs</option>
        </select>
      </div>

      {/* Memory items */}
      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={item.id}
            onClick={() => setSelected(item)}
            className="rounded-lg border border-border bg-surface p-4 hover:border-accent/20 transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-surface-hover text-muted">
                {TYPE_ICON[item.type]}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-sm font-medium truncate">{item.title}</h3>
                  <Badge variant={TYPE_VARIANT[item.type] as "default" | "accent" | "success" | "info"}>
                    {item.type}
                  </Badge>
                  <button
                    onClick={(e) => deleteMemory(e, item.id)}
                    className="ml-auto shrink-0 text-muted hover:text-red-400 transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <p className="text-xs text-muted line-clamp-2 mb-2">
                  {item.content}
                </p>
                <div className="flex items-center gap-2">
                  {item.tags?.map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-surface-hover px-1.5 py-0.5 text-[10px] font-mono text-muted"
                    >
                      {tag}
                    </span>
                  ))}
                  <span className="text-xs text-muted ml-auto">
                    {new Date(item.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <EmptyState
            icon={Brain}
            title="No memory items"
            description="Captured knowledge will appear here — notes, insights, decisions, and references."
          />
        )}
      </div>

      {/* Memory Detail Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title || "Memory Item"}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-surface-hover text-muted">
                {TYPE_ICON[selected.type]}
              </div>
              <Badge variant={TYPE_VARIANT[selected.type] as "default" | "accent" | "success" | "info"}>
                {selected.type}
              </Badge>
              <span className="text-xs text-muted ml-auto">
                {new Date(selected.created_at).toLocaleString()}
              </span>
            </div>

            <div>
              <label className="text-xs text-muted">Content</label>
              <p className="text-sm mt-1 whitespace-pre-wrap">{selected.content || "No content."}</p>
            </div>

            {selected.tags && selected.tags.length > 0 && (
              <div>
                <label className="text-xs text-muted">Tags</label>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {selected.tags.map((tag) => (
                    <span key={tag} className="rounded-md border border-border bg-background px-2 py-0.5 text-xs text-muted font-mono">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setSelected(null)}
                className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover"
              >
                Close
              </button>
              <button
                onClick={(e) => { deleteMemory(e, selected.id); }}
                className="flex items-center gap-1.5 rounded-md bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/25"
              >
                <Trash2 size={12} />
                Delete
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create Memory Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title="Add Memory"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Type</label>
            <div className="flex flex-wrap gap-1.5">
              {MEMORY_TYPES.map((t) => (
                <button
                  key={t}
                  onClick={() => setForm({ ...form, type: t })}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    form.type === t
                      ? "border-accent bg-accent/15 text-accent"
                      : "border-border text-muted hover:bg-surface-hover"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Title</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Key insight from competitor analysis"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:ring-1 focus:ring-accent"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Content</label>
            <textarea
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Write the memory content..."
              rows={4}
              className="w-full resize-none rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Tags (comma-separated)</label>
            <input
              type="text"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              placeholder="e.g. strategy, competitor, Q2"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={() => setShowCreate(false)}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover"
            >
              Cancel
            </button>
            <button
              onClick={createMemory}
              disabled={!form.title.trim()}
              className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-40"
            >
              Save Memory
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
