export interface User {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  role: "admin" | "member";
  created_at: string;
}

export interface Agent {
  id: string;
  slug: string;
  name: string;
  description: string;
  role: string;
  status: "active" | "idle" | "error" | "disabled";
  tools: string[];
  config: Record<string, unknown>;
  icon_url: string | null;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  status: "active" | "archived" | "paused";
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: "pending" | "in_progress" | "blocked" | "done" | "cancelled";
  priority: "low" | "medium" | "high" | "critical";
  assigned_agent_id: string | null;
  assigned_user_id: string | null;
  project_id: string | null;
  parent_task_id: string | null;
  due_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  status: "draft" | "active" | "paused" | "completed";
  steps: WorkflowStep[];
  current_step: number;
  project_id: string | null;
  created_by: string;
  created_at: string;
}

export interface WorkflowStep {
  name: string;
  agent_id: string | null;
  action: string;
  status: "pending" | "running" | "done" | "failed";
}

export interface MemoryItem {
  id: string;
  type: "note" | "insight" | "decision" | "reference" | "log" | "task";
  title: string;
  content: string;
  summary: string | null;
  source: string | null;
  source_agent_id: string | null;
  project_id: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface Signal {
  id: string;
  type: "market" | "competitor" | "internal" | "news" | "risk" | "opportunity";
  title: string;
  summary: string;
  source: string;
  urgency: "low" | "medium" | "high" | "critical";
  project_id: string | null;
  agent_id: string | null;
  read: boolean;
  created_at: string;
}

export interface Approval {
  id: string;
  type: "task" | "workflow" | "decision" | "agent_action";
  reference_id: string;
  requested_by_agent: string | null;
  assigned_to_user: string;
  status: "pending" | "approved" | "rejected" | "expired";
  notes: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: "user" | "agent" | "system";
  agent_id: string | null;
  content: string;
  created_at: string;
}

export interface Prediction {
  id: string;
  question: string;
  time_horizon: string;
  scope:
    | "market"
    | "regulation"
    | "technology"
    | "macro"
    | "company"
    | "person"
    | "internal";
  success_condition: string | null;
  base_rate: string | null;
  status:
    | "active"
    | "resolved_correct"
    | "resolved_incorrect"
    | "expired"
    | "archived";
  bull_case: string | null;
  base_case: string | null;
  bear_case: string | null;
  prob_bull: number | null;
  prob_base: number | null;
  prob_bear: number | null;
  key_drivers: string[] | null;
  leading_signals: string[] | null;
  confirmation_triggers: string[] | null;
  invalidation_triggers: string[] | null;
  hidden_assumption: string | null;
  strongest_counterargument: string | null;
  decision_implication: string | null;
  urgency: "low" | "medium" | "high" | "critical";
  next_review_at: string | null;
  review_cadence: "weekly" | "monthly" | "quarterly" | null;
  actual_outcome: string | null;
  resolved_at: string | null;
  project_id: string | null;
  agent_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface DashboardSummary {
  total_agents: number;
  active_agents: number;
  total_tasks: number;
  pending_tasks: number;
  in_progress_tasks: number;
  done_tasks: number;
  total_signals: number;
  unread_signals: number;
  total_projects: number;
  active_projects: number;
  pending_approvals: number;
  total_memories: number;
  total_workflows: number;
  total_predictions: number;
  active_predictions: number;
}

export interface Entity {
  id: string;
  type: "person" | "company" | "product" | "concept" | "other";
  name: string;
  description: string;
  project_id: string | null;
  created_at: string;
}

export interface Decision {
  id: string;
  title: string;
  description: string;
  status: "proposed" | "approved" | "rejected" | "deferred";
  decided_by: string | null;
  project_id: string | null;
  created_at: string;
}
