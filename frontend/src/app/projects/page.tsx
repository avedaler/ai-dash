"use client";

import { useEffect, useState } from "react";
import { FolderKanban, Plus, FolderOpen, Loader2, MoreVertical, Pencil, Trash2, X, Save } from "lucide-react";
import Badge from "@/components/ui/Badge";
import type { Project } from "@/types";
import { useToast } from "@/components/ui/Toast";
import { vault, formatProjectDoc } from "@/lib/vault-client";
import { useVaultSync } from "@/hooks/useVaultSync";

const STATUS_VARIANT: Record<string, "success" | "warning" | "info" | "default"> = {
  active: "success",
  paused: "warning",
  done: "info",
  archived: "default",
};

const STATUS_OPTIONS: Project["status"][] = ["active", "paused", "done", "archived"];

interface ProjectForm {
  name: string;
  description: string;
  status: Project["status"];
  progress: number;
  due_date: string;
}

const EMPTY_FORM: ProjectForm = { name: "", description: "", status: "active", progress: 0, due_date: "" };

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [filter, setFilter] = useState<"all" | Project["status"]>("all");
  const [vaultReady, setVaultReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProjectForm>(EMPTY_FORM);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const toast = useToast();

  const loadFromVault = async () => {
    setLoading(true);
    try {
      await vault.getConfig();
      setVaultReady(true);
      const { entries } = await vault.list("02_Projects");
      const mdFiles = entries.filter((e) => e.name.endsWith(".md"));
      const loaded: Project[] = [];
      for (const file of mdFiles) {
        try {
          const doc = await vault.read(file.path);
          loaded.push({
            id: file.path,
            name: doc.frontmatter.title || doc.body.match(/^# (.+)/m)?.[1] || file.name.replace(".md", "").replace(/_/g, " "),
            description: doc.body.replace(/^#+ .+\n*/gm, "").trim(),
            status: (doc.frontmatter.status as Project["status"]) || "active",
            progress: parseInt(doc.frontmatter.progress || "0", 10),
            tasks_total: parseInt(doc.frontmatter.tasks_total || "0", 10),
            tasks_done: parseInt(doc.frontmatter.tasks_done || "0", 10),
            due_date: doc.frontmatter.due_date || null,
            created_at: doc.frontmatter.created || new Date().toISOString(),
            updated_at: doc.frontmatter.updated || doc.frontmatter.created || new Date().toISOString(),
          });
        } catch { /* skip */ }
      }
      setProjects(loaded);
    } catch { /* vault not configured */ } finally {
      setLoading(false);
    }
  };

  useVaultSync(loadFromVault);
  useEffect(() => { loadFromVault(); }, []);

  const filtered = filter === "all" ? projects : projects.filter((p) => p.status === filter);

  const openNew = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowForm(true);
    setMenuOpen(null);
  };

  const openEdit = (p: Project) => {
    setForm({
      name: p.name,
      description: p.description,
      status: p.status,
      progress: p.progress,
      due_date: p.due_date || "",
    });
    setEditingId(p.id);
    setShowForm(true);
    setMenuOpen(null);
  };

  const saveProject = async () => {
    if (!form.name.trim()) {
      toast.add("error", "Project name is required");
      return;
    }

    const filename = form.name.replace(/[^a-zA-Z0-9_\- ]/g, "").replace(/\s+/g, "_");
    const md = [
      "---",
      `title: ${form.name}`,
      `status: ${form.status}`,
      `progress: ${form.progress}`,
      form.due_date ? `due_date: ${form.due_date}` : null,
      `created: ${new Date().toISOString()}`,
      "---",
      "",
      form.description || "",
      "",
    ].filter((l) => l !== null).join("\n");

    if (vaultReady) {
      try {
        if (editingId && editingId !== `02_Projects/${filename}.md`) {
          try { await vault.write(editingId, ""); } catch { /* old file cleanup */ }
        }
        await vault.write(`02_Projects/${filename}.md`, md);
        toast.add("success", editingId ? `Updated "${form.name}"` : `Created "${form.name}"`);
        setShowForm(false);
        setEditingId(null);
        loadFromVault();
      } catch {
        toast.add("error", "Failed to save — check vault");
      }
    } else {
      const p: Project = {
        id: crypto.randomUUID(),
        name: form.name,
        description: form.description,
        status: form.status,
        progress: form.progress,
        tasks_total: 0,
        tasks_done: 0,
        due_date: form.due_date || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (editingId) {
        setProjects((prev) => prev.map((x) => x.id === editingId ? p : x));
      } else {
        setProjects((prev) => [p, ...prev]);
      }
      toast.add("success", editingId ? "Project updated" : "Project created (local only)");
      setShowForm(false);
      setEditingId(null);
    }
  };

  const deleteProject = async (p: Project) => {
    setMenuOpen(null);
    if (vaultReady) {
      try {
        await vault.write(p.id, "");
        toast.add("info", `Deleted "${p.name}"`);
        loadFromVault();
      } catch {
        toast.add("error", "Delete failed");
      }
    } else {
      setProjects((prev) => prev.filter((x) => x.id !== p.id));
      toast.add("info", `Deleted "${p.name}"`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold">Projects</h1>
          <p className="text-sm text-muted mt-1">Track what you&apos;re building</p>
        </div>
        <div className="flex items-center gap-2">
          {vaultReady && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-400 mr-2">
              <FolderOpen size={12} />
              Vault
            </div>
          )}
          <button
            onClick={openNew}
            className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <Plus size={14} />
            New Project
          </button>
        </div>
      </div>

      {/* New / Edit Form */}
      {showForm && (
        <div className="rounded-lg border border-accent/30 bg-surface p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium">{editingId ? "Edit Project" : "New Project"}</h3>
            <button onClick={() => { setShowForm(false); setEditingId(null); }} className="text-muted hover:text-foreground">
              <X size={16} />
            </button>
          </div>

          <div>
            <label className="text-xs text-muted block mb-1">Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Project name"
              autoFocus
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="text-xs text-muted block mb-1">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="What's this project about?"
              rows={2}
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent resize-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-muted block mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as Project["status"] })}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Progress (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.progress}
                onChange={(e) => setForm({ ...form, progress: Math.min(100, Math.max(0, parseInt(e.target.value) || 0)) })}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Due Date</label>
              <input
                type="date"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              onClick={() => { setShowForm(false); setEditingId(null); }}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={saveProject}
              className="flex items-center gap-1.5 rounded-md bg-accent px-4 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
            >
              <Save size={12} />
              {editingId ? "Update" : "Create"}
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-1">
        {(["all", "active", "paused", "done", "archived"] as const).map((s) => (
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
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((p) => (
            <div key={p.id} className="rounded-lg border border-border bg-surface p-4 hover:border-accent/30 transition-colors">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <FolderKanban size={16} className="text-accent shrink-0" />
                  <h3 className="text-sm font-medium">{p.name}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={STATUS_VARIANT[p.status] || "default"}>{p.status}</Badge>
                  <div className="relative">
                    <button
                      onClick={() => setMenuOpen(menuOpen === p.id ? null : p.id)}
                      className="flex h-6 w-6 items-center justify-center rounded-md text-muted hover:bg-surface-hover hover:text-foreground transition-colors"
                    >
                      <MoreVertical size={14} />
                    </button>
                    {menuOpen === p.id && (
                      <div className="absolute right-0 top-7 z-10 rounded-md border border-border bg-surface shadow-lg py-1 min-w-[120px]">
                        <button
                          onClick={() => openEdit(p)}
                          className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-foreground hover:bg-surface-hover transition-colors"
                        >
                          <Pencil size={12} /> Edit
                        </button>
                        <button
                          onClick={() => deleteProject(p)}
                          className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-red-400 hover:bg-surface-hover transition-colors"
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted mb-3">{p.description}</p>

              <div className="mb-2">
                <div className="flex items-center justify-between text-xs text-muted mb-1">
                  <span>{p.tasks_done}/{p.tasks_total} tasks</span>
                  <span>{p.progress}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-surface-hover overflow-hidden">
                  <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${p.progress}%` }} />
                </div>
              </div>

              {p.due_date && (
                <p className="text-xs text-muted">
                  Due {new Date(p.due_date).toLocaleDateString()}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {!loading && filtered.length === 0 && !showForm && (
        <p className="text-sm text-muted text-center py-12">
          {vaultReady ? "No projects yet. Create one above." : "Set up your vault in Settings to see projects."}
        </p>
      )}
    </div>
  );
}
