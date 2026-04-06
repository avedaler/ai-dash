"use client";

import { useEffect, useState } from "react";
import { FolderKanban, Circle, Pause, Archive, Plus, Trash2, Pencil } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { Project } from "@/types";

const STATUS_CONFIG: Record<string, { variant: string }> = {
  active: { variant: "success" },
  paused: { variant: "warning" },
  archived: { variant: "default" },
};

const STATUS_OPTIONS = ["active", "paused", "archived"];

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [form, setForm] = useState({ name: "", description: "", status: "active" });
  const toast = useToast();

  const load = () => api.get<Project[]>("/api/projects").then(setProjects);

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setForm({ name: "", description: "", status: "active" });
    setEditing(null);
    setShowCreate(true);
  };

  const openEdit = (p: Project) => {
    setForm({ name: p.name, description: p.description || "", status: p.status });
    setEditing(p);
    setShowCreate(true);
  };

  const saveProject = async () => {
    if (!form.name.trim()) return;
    try {
      if (editing) {
        await api.put(`/api/projects/${editing.id}`, form);
        toast.add("success", "Project updated");
      } else {
        await api.post("/api/projects", form);
        toast.add("success", "Project created");
      }
      setShowCreate(false);
      load();
    } catch {
      toast.add("error", `Failed to ${editing ? "update" : "create"} project`);
    }
  };

  const deleteProject = async (id: string) => {
    try {
      await api.delete(`/api/projects/${id}`);
      toast.add("success", "Project deleted");
      load();
    } catch {
      toast.add("error", "Failed to delete project");
    }
  };

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Organize work, tasks, and context around key initiatives"
        actions={
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <Plus size={14} />
            New Project
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => {
          const cfg = STATUS_CONFIG[project.status] || STATUS_CONFIG.active;
          return (
            <div
              key={project.id}
              className="rounded-lg border border-border bg-surface p-5 hover:border-accent/20 transition-colors"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/15">
                  <FolderKanban size={18} className="text-accent" />
                </div>
                <Badge variant={cfg.variant as "success" | "warning" | "default"}>
                  {project.status}
                </Badge>
              </div>
              <h3 className="text-sm font-semibold mb-1">{project.name}</h3>
              <p className="text-xs text-muted line-clamp-2 mb-3">
                {project.description}
              </p>
              <div className="flex items-center justify-between text-xs text-muted">
                <span>
                  Created {new Date(project.created_at).toLocaleDateString()}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEdit(project)}
                    className="flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-surface-hover hover:text-foreground transition-colors"
                    title="Edit project"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    onClick={() => deleteProject(project.id)}
                    className="flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-red-500/15 hover:text-red-400 transition-colors"
                    title="Delete project"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {projects.length === 0 && (
        <EmptyState
          icon={FolderKanban}
          title="No projects"
          description="Create projects to organize tasks, memory, and workflows."
        />
      )}

      {/* Create / Edit Project Modal */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title={editing ? "Edit Project" : "New Project"}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. AI Platform Launch"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:ring-1 focus:ring-accent"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="What is this project about?"
              rows={3}
              className="w-full resize-none rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Status</label>
            <div className="flex gap-2">
              {STATUS_OPTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => setForm({ ...form, status: s })}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    form.status === s
                      ? "border-accent bg-accent/15 text-accent"
                      : "border-border text-muted hover:bg-surface-hover"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={() => setShowCreate(false)}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover"
            >
              Cancel
            </button>
            <button
              onClick={saveProject}
              disabled={!form.name.trim()}
              className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-40"
            >
              {editing ? "Save Changes" : "Create Project"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
