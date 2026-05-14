export interface User {
  id: string;
  name: string;
  email: string;
}

export interface CaptureItem {
  id: string;
  content: string;
  type: "thought" | "idea" | "task" | "note";
  created_at: string;
  processed: boolean;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  status: "active" | "paused" | "done" | "archived";
  progress: number;
  tasks_total: number;
  tasks_done: number;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Idea {
  id: string;
  title: string;
  description: string;
  status: "raw" | "developing" | "ready" | "archived";
  tags: string[];
  source: string | null;
  created_at: string;
}

export interface Decision {
  id: string;
  title: string;
  context: string;
  outcome: string;
  status: "pending" | "decided" | "revisit";
  decided_at: string | null;
  tags: string[];
  created_at: string;
}

export interface MoodEntry {
  id: string;
  date: string;
  mood: 1 | 2 | 3 | 4 | 5;
  energy: 1 | 2 | 3 | 4 | 5;
  sleep_hours: number;
  notes: string;
}

export interface WeeklyReview {
  id: string;
  week_start: string;
  wins: string[];
  challenges: string[];
  lessons: string[];
  next_week_focus: string[];
  mood_avg: number;
  energy_avg: number;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  actions?: ChatAction[];
}

export interface ChatAction {
  label: string;
  type: "save_idea" | "save_decision" | "update_project" | "add_review" | "archive";
}

export interface DashboardSummary {
  inbox_count: number;
  active_projects: number;
  open_ideas: number;
  pending_decisions: number;
  mood_today: number | null;
  energy_today: number | null;
  week_focus: string[];
}
