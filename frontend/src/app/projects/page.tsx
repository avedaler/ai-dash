"use client";

import { useEffect, useState } from "react";
import {
  FolderKanban, Plus, FolderOpen, Loader2, MoreVertical, Pencil, Trash2,
  X, Save, ArrowLeft, CheckSquare, Square, StickyNote, ListPlus, FileText,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import type { Project } from "@/types";
import { useToast } from "@/components/ui/Toast";
import { vault } from "@/lib/vault-client";
import { useVaultSync } from "@/hooks/useVaultSync";

const STATUS_VARIANT: Record<string, "success" | "warning" | "info" | "default"> = {
  active: "success", paused: "warning", done: "info", archived: "default",
};
const STATUS_OPTIONS: Project["status"][] = ["active", "paused", "done", "archived"];

interface ProjectForm {
  name: string;
  description: string;
  status: Project["status"];
  progress: number;
  due_date: string;
}

interface TaskItem {
  text: string;
  done: boolean;
}

interface ProjectDetail {
  id: string;
  raw: string;
  frontmatter: Record<string, string>;
  name: string;
  description: string;
  status: Project["status"];
  progress: number;
  due_date: string | null;
  tasks: TaskItem[];
  notes: string[];
}

const EMPTY_FORM: ProjectForm = { name: "", description: "", status: "active", progress: 0, due_date: "" };

function parseProjectDetail(id: string, doc: { raw: string; frontmatter: Record<string, string>; body: string }): ProjectDetail {
  const tasks: TaskItem[] = [];
  const notes: string[] = [];
  let description = "";

  const lines = doc.body.split("\n");
  let section: "desc" | "tasks" | "notes" = "desc";

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^##\s*tasks?\s*$/i.test(trimmed)) { section = "tasks"; continue; }
    if (/^##\s*notes?\s*$/i.test(trimmed)) { section = "notes"; continue; }
    if (/^##\s/.test(trimmed)) { section = "desc"; continue; }

    if (section === "tasks") {
      const taskMatch = trimmed.match(/^- \[([ xX])\]\s*(.+)$/);
      if (taskMatch) {
        tasks.push({ text: taskMatch[2], done: taskMatch[1] !== " " });
      }
    } else if (section === "notes") {
      const noteMatch = trimmed.match(/^- (.+)$/);
      if (noteMatch) notes.push(noteMatch[1]);
    } else if (section === "desc") {
      if (trimmed && !/^#/.test(trimmed)) description += (description ? "\n" : "") + trimmed;
    }
  }

  if (!description) {
    description = doc.body.replace(/^#+ .+\n*/gm, "").replace(/- \[[ xX]\].+\n?/g, "").replace(/^- .+\n?/gm, "").trim();
  }

  return {
    id,
    raw: doc.raw,
    frontmatter: doc.frontmatter,
    name: doc.frontmatter.title || id.replace("02_Projects/", "").replace(".md", "").replace(/_/g, " "),
    description,
    status: (doc.frontmatter.status as Project["status"]) || "active",
    progress: parseInt(doc.frontmatter.progress || "0", 10),
    due_date: doc.frontmatter.due_date || null,
    tasks,
    notes,
  };
}

function buildProjectMarkdown(detail: ProjectDetail): string {
  const lines = [
    "---",
    `title: ${detail.name}`,
    `status: ${detail.status}`,
    `progress: ${detail.progress}`,
    detail.due_date ? `due_date: ${detail.due_date}` : null,
    `created: ${detail.frontmatter.created || new Date().toISOString()}`,
    `updated: ${new Date().toISOString()}`,
    "---",
    "",
    detail.description || "",
    "",
  ].filter((l) => l !== null) as string[];

  if (detail.tasks.length > 0) {
    lines.push("## Tasks", "");
    for (const t of detail.tasks) {
      lines.push(`- [${t.done ? "x" : " "}] ${t.text}`);
    }
    lines.push("");
  }

  if (detail.notes.length > 0) {
    lines.push("## Notes", "");
    for (const n of detail.notes) {
      lines.push(`- ${n}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [filter, setFilter] = useState<"all" | Project["status"]>("all");
  const [vaultReady, setVaultReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProjectForm>(EMPTY_FORM);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  // Detail view
  const [detail, setDetail] = useState<ProjectDetail | null>(null);
  const [newTask, setNewTask] = useState("");
  const [newNote, setNewNote] = useState("");
  const [saving, setSaving] = useState(false);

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
          const tasks = (doc.body.match(/- \[[ xX]\]/g) || []);
          const done = (doc.body.match(/- \[[xX]\]/g) || []);
          const total = tasks.length;
          const doneCount = done.length;
          const progress = total > 0 ? Math.round((doneCount / total) * 100) : parseInt(doc.frontmatter.progress || "0", 10);
          loaded.push({
            id: file.path,
            name: doc.frontmatter.title || file.name.replace(".md", "").replace(/_/g, " "),
            description: doc.body.replace(/^#+ .+\n*/gm, "").replace(/- \[[ xX]\].+\n?/g, "").replace(/^- .+\n?/gm, "").trim().slice(0, 120),
            status: (doc.frontmatter.status as Project["status"]) || "active",
            progress,
            tasks_total: total,
            tasks_done: doneCount,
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

  const openProject = async (p: Project) => {
    if (!vaultReady) return;
    try {
      const doc = await vault.read(p.id);
      setDetail(parseProjectDetail(p.id, doc));
    } catch {
      toast.add("error", "Failed to load project");
    }
  };

  const saveDetail = async (updated: ProjectDetail) => {
    setSaving(true);
    try {
      const doneCount = updated.tasks.filter((t) => t.done).length;
      const total = updated.tasks.length;
      updated.progress = total > 0 ? Math.round((doneCount / total) * 100) : updated.progress;
      const md = buildProjectMarkdown(updated);
      await vault.write(updated.id, md);
      setDetail(updated);
      loadFromVault();
    } catch {
      toast.add("error", "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const toggleTask = (index: number) => {
    if (!detail) return;
    const tasks = [...detail.tasks];
    tasks[index] = { ...tasks[index], done: !tasks[index].done };
    saveDetail({ ...detail, tasks });
  };

  const addTask = () => {
    if (!detail || !newTask.trim()) return;
    const tasks = [...detail.tasks, { text: newTask.trim(), done: false }];
    setNewTask("");
    saveDetail({ ...detail, tasks });
  };

  const deleteTask = (index: number) => {
    if (!detail) return;
    const tasks = detail.tasks.filter((_, i) => i !== index);
    saveDetail({ ...detail, tasks });
  };

  const addNote = () => {
    if (!detail || !newNote.trim()) return;
    const notes = [...detail.notes, newNote.trim()];
    setNewNote("");
    saveDetail({ ...detail, notes });
  };

  const deleteNote = (index: number) => {
    if (!detail) return;
    const notes = detail.notes.filter((_, i) => i !== index);
    saveDetail({ ...detail, notes });
  };

  const updateDetailField = (field: keyof Pick<ProjectDetail, "name" | "description" | "status" | "due_date">, value: string) => {
    if (!detail) return;
    const updated = { ...detail, [field]: value };
    setDetail(updated);
  };

  const saveDetailFields = () => {
    if (!detail) return;
    saveDetail(detail);
    toast.add("success", "Saved");
  };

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
      "## Tasks",
      "",
      "## Notes",
      "",
    ].filter((l) => l !== null).join("\n");

    if (vaultReady) {
      try {
        if (editingId && editingId !== `02_Projects/${filename}.md`) {
          try { await vault.write(editingId, ""); } catch { /* cleanup */ }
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
      toast.add("info", "Vault not configured");
    }
  };

  const deleteProject = async (p: Project) => {
    setMenuOpen(null);
    if (vaultReady) {
      try {
        await vault.write(p.id, "");
        toast.add("info", `Deleted "${p.name}"`);
        if (detail?.id === p.id) setDetail(null);
        loadFromVault();
      } catch { toast.add("error", "Delete failed"); }
    }
  };

  // ---- Detail View ----
  if (detail) {
    const doneCount = detail.tasks.filter((t) => t.done).length;
    const totalTasks = detail.tasks.length;
    const progress = totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : detail.progress;

    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <button onClick={() => { setDetail(null); loadFromVault(); }}
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-surface-hover hover:text-foreground transition-colors">
            <ArrowLeft size={18} />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <FolderKanban size={18} className="text-accent shrink-0" />
              <input
                type="text"
                value={detail.name}
                onChange={(e) => updateDetailField("name", e.target.value)}
                onBlur={saveDetailFields}
                className="text-xl font-semibold bg-transparent outline-none w-full"
              />
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={detail.status}
              onChange={(e) => { updateDetailField("status", e.target.value); setTimeout(saveDetailFields, 0); }}
              className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-accent"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
              ))}
            </select>
            <Badge variant={STATUS_VARIANT[detail.status] || "default"}>{progress}%</Badge>
            {saving && <Loader2 size={14} className="animate-spin text-muted" />}
          </div>
        </div>

        {/* Progress bar */}
        <div>
          <div className="flex items-center justify-between text-xs text-muted mb-1">
            <span>{doneCount}/{totalTasks} tasks completed</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-surface-hover overflow-hidden">
            <div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>

        {/* Description */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <label className="text-xs text-muted block mb-1.5">Description</label>
          <textarea
            value={detail.description}
            onChange={(e) => updateDetailField("description", e.target.value)}
            onBlur={saveDetailFields}
            placeholder="What's this project about?"
            rows={2}
            className="w-full bg-transparent text-sm outline-none resize-none placeholder:text-muted"
          />
          {detail.due_date !== null && (
            <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border">
              <span className="text-xs text-muted">Due:</span>
              <input
                type="date"
                value={detail.due_date || ""}
                onChange={(e) => updateDetailField("due_date", e.target.value)}
                onBlur={saveDetailFields}
                className="rounded-md border border-border bg-background px-2 py-1 text-xs outline-none focus:border-accent"
              />
            </div>
          )}
          {detail.due_date === null && (
            <button onClick={() => { setDetail({ ...detail, due_date: "" }); }}
              className="text-xs text-muted hover:text-accent mt-2 transition-colors">
              + Add due date
            </button>
          )}
        </div>

        {/* Tasks */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium flex items-center gap-1.5">
              <CheckSquare size={14} className="text-accent" />
              Tasks
            </h3>
            <span className="text-[10px] text-muted">{doneCount}/{totalTasks}</span>
          </div>

          <div className="space-y-1 mb-3">
            {detail.tasks.map((t, i) => (
              <div key={i} className="flex items-center gap-2 group rounded-md px-1 -mx-1 py-0.5 hover:bg-surface-hover transition-colors">
                <button onClick={() => toggleTask(i)} className="shrink-0">
                  {t.done
                    ? <CheckSquare size={16} className="text-accent" />
                    : <Square size={16} className="text-muted" />
                  }
                </button>
                <span className={`text-sm flex-1 ${t.done ? "line-through text-muted" : ""}`}>{t.text}</span>
                <button onClick={() => deleteTask(i)}
                  className="opacity-0 group-hover:opacity-100 text-muted hover:text-red-400 transition-all shrink-0">
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            {detail.tasks.length === 0 && (
              <p className="text-xs text-muted py-2">No tasks yet</p>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-border">
            <ListPlus size={14} className="text-muted shrink-0" />
            <input
              type="text"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") addTask(); }}
              placeholder="Add a task..."
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
            />
            <button onClick={addTask} disabled={!newTask.trim()}
              className="text-xs text-accent hover:text-accent-hover disabled:opacity-40 font-medium transition-colors">
              Add
            </button>
          </div>
        </div>

        {/* Notes */}
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium flex items-center gap-1.5">
              <StickyNote size={14} className="text-amber-400" />
              Notes
            </h3>
            <span className="text-[10px] text-muted">{detail.notes.length}</span>
          </div>

          <div className="space-y-1 mb-3">
            {detail.notes.map((n, i) => (
              <div key={i} className="flex items-start gap-2 group rounded-md px-1 -mx-1 py-1 hover:bg-surface-hover transition-colors">
                <FileText size={12} className="text-muted mt-0.5 shrink-0" />
                <p className="text-sm flex-1">{n}</p>
                <button onClick={() => deleteNote(i)}
                  className="opacity-0 group-hover:opacity-100 text-muted hover:text-red-400 transition-all shrink-0 mt-0.5">
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            {detail.notes.length === 0 && (
              <p className="text-xs text-muted py-2">No notes yet</p>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-border">
            <StickyNote size={14} className="text-muted shrink-0" />
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") addNote(); }}
              placeholder="Add a note..."
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
            />
            <button onClick={addNote} disabled={!newNote.trim()}
              className="text-xs text-accent hover:text-accent-hover disabled:opacity-40 font-medium transition-colors">
              Add
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---- List View ----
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
              <FolderOpen size={12} /> Vault
            </div>
          )}
          <button onClick={openNew}
            className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors">
            <Plus size={14} /> New Project
          </button>
        </div>
      </div>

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
            <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Project name" autoFocus
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent" />
          </div>
          <div>
            <label className="text-xs text-muted block mb-1">Description</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="What's this project about?" rows={2}
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent resize-none" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-muted block mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Project["status"] })}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent">
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Due Date</label>
              <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => { setShowForm(false); setEditingId(null); }}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover transition-colors">
              Cancel
            </button>
            <button onClick={saveProject}
              className="flex items-center gap-1.5 rounded-md bg-accent px-4 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors">
              <Save size={12} /> {editingId ? "Update" : "Create"}
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-1">
        {(["all", "active", "paused", "done", "archived"] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === s ? "bg-accent/15 text-accent" : "text-muted hover:bg-surface-hover hover:text-foreground"
            }`}>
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
            <div key={p.id} onClick={() => openProject(p)}
              className="rounded-lg border border-border bg-surface p-4 hover:border-accent/30 transition-colors cursor-pointer">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <FolderKanban size={16} className="text-accent shrink-0" />
                  <h3 className="text-sm font-medium">{p.name}</h3>
                </div>
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <Badge variant={STATUS_VARIANT[p.status] || "default"}>{p.status}</Badge>
                  <div className="relative">
                    <button onClick={() => setMenuOpen(menuOpen === p.id ? null : p.id)}
                      className="flex h-6 w-6 items-center justify-center rounded-md text-muted hover:bg-surface-hover hover:text-foreground transition-colors">
                      <MoreVertical size={14} />
                    </button>
                    {menuOpen === p.id && (
                      <div className="absolute right-0 top-7 z-10 rounded-md border border-border bg-surface shadow-lg py-1 min-w-[120px]">
                        <button onClick={() => openEdit(p)}
                          className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-foreground hover:bg-surface-hover transition-colors">
                          <Pencil size={12} /> Edit
                        </button>
                        <button onClick={() => deleteProject(p)}
                          className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-red-400 hover:bg-surface-hover transition-colors">
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              {p.description && <p className="text-xs text-muted mb-3 line-clamp-2">{p.description}</p>}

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
                <p className="text-xs text-muted">Due {new Date(p.due_date).toLocaleDateString()}</p>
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
