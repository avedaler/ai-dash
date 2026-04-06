"use client";

import { useEffect, useState } from "react";
import { GitBranch, Circle, Play, Pause, CheckCircle, Plus, Trash2, X, GripVertical } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { Workflow, Agent, WorkflowStep } from "@/types";

const STATUS_CONFIG: Record<string, { variant: string; icon: React.ReactNode }> = {
  draft: { variant: "default", icon: <Circle size={14} className="text-zinc-500" /> },
  active: { variant: "success", icon: <Play size={14} className="text-emerald-400" /> },
  paused: { variant: "warning", icon: <Pause size={14} className="text-amber-400" /> },
  completed: { variant: "info", icon: <CheckCircle size={14} className="text-blue-400" /> },
};

const EMPTY_STEP: WorkflowStep = { name: "", agent_id: null, action: "", status: "pending" };

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Workflow | null>(null);
  const [form, setForm] = useState({ name: "", description: "" });
  const [steps, setSteps] = useState<WorkflowStep[]>([]);
  const toast = useToast();

  const load = () => api.get<Workflow[]>("/api/workflows").then(setWorkflows);

  useEffect(() => {
    load();
    api.get<Agent[]>("/api/agents").then(setAgents);
  }, []);

  const openCreate = () => {
    setForm({ name: "", description: "" });
    setSteps([{ ...EMPTY_STEP }]);
    setEditing(null);
    setShowCreate(true);
  };

  const openEdit = (wf: Workflow) => {
    setForm({ name: wf.name, description: wf.description || "" });
    setSteps(wf.steps && wf.steps.length > 0 ? [...wf.steps] : [{ ...EMPTY_STEP }]);
    setEditing(wf);
    setShowCreate(true);
  };

  const saveWorkflow = async () => {
    if (!form.name.trim()) return;
    const validSteps = steps.filter((s) => s.name.trim());
    try {
      if (editing) {
        await api.put(`/api/workflows/${editing.id}`, {
          name: form.name,
          description: form.description,
          steps: validSteps,
        });
        toast.add("success", "Workflow updated");
      } else {
        await api.post("/api/workflows", {
          name: form.name,
          description: form.description,
          status: "draft",
          steps: validSteps,
          current_step: 0,
        });
        toast.add("success", "Workflow created");
      }
      setShowCreate(false);
      load();
    } catch {
      toast.add("error", `Failed to ${editing ? "update" : "create"} workflow`);
    }
  };

  const updateStatus = async (wf: Workflow, status: string) => {
    try {
      await api.put(`/api/workflows/${wf.id}`, { status });
      toast.add("success", `Workflow ${status}`);
      load();
    } catch {
      toast.add("error", "Failed to update workflow");
    }
  };

  const deleteWorkflow = async (id: string) => {
    try {
      await api.delete(`/api/workflows/${id}`);
      toast.add("success", "Workflow deleted");
      load();
    } catch {
      toast.add("error", "Failed to delete workflow");
    }
  };

  const addStep = () => setSteps([...steps, { ...EMPTY_STEP }]);
  const removeStep = (i: number) => setSteps(steps.filter((_, idx) => idx !== i));
  const updateStep = (i: number, field: keyof WorkflowStep, value: string | null) => {
    setSteps(steps.map((s, idx) => idx === i ? { ...s, [field]: value } : s));
  };

  return (
    <div>
      <PageHeader
        title="Workflows"
        description="Automated pipelines connecting agents, triggers, and actions"
        actions={
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <Plus size={14} />
            New Workflow
          </button>
        }
      />

      <div className="space-y-3">
        {workflows.map((wf) => {
          const cfg = STATUS_CONFIG[wf.status] || STATUS_CONFIG.draft;
          return (
            <div
              key={wf.id}
              className="rounded-lg border border-border bg-surface p-4 hover:border-accent/20 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-surface-hover">
                    <GitBranch size={18} className="text-muted" />
                  </div>
                  <div>
                    <h3 className="text-sm font-medium">{wf.name}</h3>
                    <p className="text-xs text-muted mt-0.5">{wf.description}</p>
                  </div>
                </div>
                <Badge variant={cfg.variant as "default" | "success" | "warning" | "info"}>
                  {wf.status}
                </Badge>
              </div>

              {/* Steps timeline */}
              {wf.steps && wf.steps.length > 0 && (
                <div className="mt-4 ml-12 flex items-center gap-2 flex-wrap">
                  {wf.steps.map((step, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <div
                        className={`rounded-md border px-2.5 py-1 text-xs ${
                          i <= wf.current_step
                            ? "border-accent/30 bg-accent/10 text-accent"
                            : "border-border text-muted"
                        }`}
                        title={step.action ? `Action: ${step.action}` : undefined}
                      >
                        {step.name}
                        {step.agent_id && (
                          <span className="text-[10px] ml-1 opacity-60">
                            @{agents.find((a) => a.id === step.agent_id)?.slug || "agent"}
                          </span>
                        )}
                      </div>
                      {i < wf.steps.length - 1 && (
                        <div className="h-px w-4 bg-border" />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Action buttons */}
              <div className="mt-3 ml-12 flex items-center gap-2">
                {(wf.status === "draft" || wf.status === "paused") && (
                  <button
                    onClick={() => updateStatus(wf, "active")}
                    className="flex items-center gap-1 rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-400 hover:bg-emerald-500/25 transition-colors"
                  >
                    <Play size={12} /> Start
                  </button>
                )}
                {wf.status === "active" && (
                  <button
                    onClick={() => updateStatus(wf, "paused")}
                    className="flex items-center gap-1 rounded-md bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-400 hover:bg-amber-500/25 transition-colors"
                  >
                    <Pause size={12} /> Pause
                  </button>
                )}
                {(wf.status === "active" || wf.status === "paused") && (
                  <button
                    onClick={() => updateStatus(wf, "completed")}
                    className="flex items-center gap-1 rounded-md bg-blue-500/15 px-2.5 py-1 text-xs font-medium text-blue-400 hover:bg-blue-500/25 transition-colors"
                  >
                    <CheckCircle size={12} /> Complete
                  </button>
                )}
                <button
                  onClick={() => openEdit(wf)}
                  className="flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-muted hover:bg-surface-hover transition-colors"
                >
                  Edit
                </button>
                <button
                  onClick={() => deleteWorkflow(wf.id)}
                  className="flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-red-400 hover:bg-red-500/15 transition-colors ml-auto"
                >
                  <Trash2 size={12} /> Delete
                </button>
              </div>
            </div>
          );
        })}
        {workflows.length === 0 && (
          <EmptyState
            icon={GitBranch}
            title="No workflows"
            description="Create automated workflows to chain agents, triggers, and actions together."
          />
        )}
      </div>

      {/* Create / Edit Workflow Modal with Step Editor */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title={editing ? "Edit Workflow" : "New Workflow"}
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Signal Processing Pipeline"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:ring-1 focus:ring-accent"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe what this workflow does..."
              rows={2}
              className="w-full resize-none rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </div>

          {/* Step Editor */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs text-muted">Steps</label>
              <button
                onClick={addStep}
                className="flex items-center gap-1 text-[10px] font-medium text-accent hover:text-accent-hover"
              >
                <Plus size={10} /> Add Step
              </button>
            </div>
            <div className="space-y-2">
              {steps.map((step, i) => (
                <div key={i} className="flex items-start gap-2 rounded-md border border-border bg-background p-2.5">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-hover text-[10px] font-medium text-muted mt-0.5">
                    {i + 1}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input
                      type="text"
                      value={step.name}
                      onChange={(e) => updateStep(i, "name", e.target.value)}
                      placeholder="Step name"
                      className="w-full rounded border border-border bg-surface px-2.5 py-1.5 text-xs focus:border-accent focus:ring-1 focus:ring-accent"
                    />
                    <div className="flex gap-2">
                      <select
                        value={step.agent_id || ""}
                        onChange={(e) => updateStep(i, "agent_id", e.target.value || null)}
                        className="flex-1 rounded border border-border bg-surface px-2 py-1.5 text-xs text-muted focus:border-accent"
                      >
                        <option value="">No agent</option>
                        {agents.map((a) => (
                          <option key={a.id} value={a.id}>@{a.slug} — {a.name}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={step.action}
                        onChange={(e) => updateStep(i, "action", e.target.value)}
                        placeholder="Action"
                        className="flex-1 rounded border border-border bg-surface px-2.5 py-1.5 text-xs focus:border-accent focus:ring-1 focus:ring-accent"
                      />
                    </div>
                  </div>
                  {steps.length > 1 && (
                    <button
                      onClick={() => removeStep(i)}
                      className="shrink-0 mt-0.5 text-muted hover:text-red-400"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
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
              onClick={saveWorkflow}
              disabled={!form.name.trim()}
              className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-40"
            >
              {editing ? "Save Changes" : "Create Workflow"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
