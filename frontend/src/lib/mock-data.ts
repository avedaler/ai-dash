import type {
  CaptureItem,
  Project,
  Idea,
  Decision,
  MoodEntry,
  WeeklyReview,
  ChatMessage,
  DashboardSummary,
} from "@/types";

export const mockCaptures: CaptureItem[] = [
  {
    id: "c1",
    content: "Look into vector databases for semantic search on personal notes",
    type: "idea",
    created_at: "2026-05-14T09:15:00Z",
    processed: false,
  },
  {
    id: "c2",
    content: "Schedule call with design team about dashboard mockups",
    type: "task",
    created_at: "2026-05-14T08:30:00Z",
    processed: false,
  },
  {
    id: "c3",
    content: "The best personal OS is one that thinks with you, not just stores for you",
    type: "thought",
    created_at: "2026-05-13T22:10:00Z",
    processed: true,
  },
  {
    id: "c4",
    content: "AI agents should have approval gates before taking irreversible actions",
    type: "note",
    created_at: "2026-05-13T16:45:00Z",
    processed: true,
  },
  {
    id: "c5",
    content: "Research RAG pipelines for local-first knowledge retrieval",
    type: "idea",
    created_at: "2026-05-13T11:00:00Z",
    processed: false,
  },
];

export const mockProjects: Project[] = [
  {
    id: "p1",
    name: "Mind OS Dashboard",
    description: "Build the unified AI operating dashboard with capture, ideas, projects, and decisions",
    status: "active",
    progress: 35,
    tasks_total: 24,
    tasks_done: 8,
    due_date: "2026-06-15",
    created_at: "2026-05-01T10:00:00Z",
    updated_at: "2026-05-14T09:00:00Z",
  },
  {
    id: "p2",
    name: "AI Agent Framework",
    description: "Custom agent orchestration with memory, routing, and approval workflows",
    status: "active",
    progress: 60,
    tasks_total: 18,
    tasks_done: 11,
    due_date: "2026-06-01",
    created_at: "2026-04-15T10:00:00Z",
    updated_at: "2026-05-13T15:00:00Z",
  },
  {
    id: "p3",
    name: "Knowledge Vault",
    description: "Markdown-based structured memory with vector search and entity linking",
    status: "active",
    progress: 20,
    tasks_total: 15,
    tasks_done: 3,
    due_date: "2026-07-01",
    created_at: "2026-05-05T10:00:00Z",
    updated_at: "2026-05-12T10:00:00Z",
  },
  {
    id: "p4",
    name: "Intelflow Signals",
    description: "Market and competitor monitoring pipeline",
    status: "paused",
    progress: 45,
    tasks_total: 12,
    tasks_done: 5,
    due_date: null,
    created_at: "2026-03-20T10:00:00Z",
    updated_at: "2026-04-30T10:00:00Z",
  },
];

export const mockIdeas: Idea[] = [
  {
    id: "i1",
    title: "Voice-to-structured-note pipeline",
    description: "Record voice memos that auto-transcribe and get structured into tagged notes with entities extracted",
    status: "developing",
    tags: ["ai", "capture", "voice"],
    source: "Morning walk",
    created_at: "2026-05-12T07:30:00Z",
  },
  {
    id: "i2",
    title: "Decision journal with counterfactual tracking",
    description: "Log decisions with expected outcomes, then revisit to see if the reasoning held up",
    status: "raw",
    tags: ["decisions", "reflection"],
    source: null,
    created_at: "2026-05-11T20:00:00Z",
  },
  {
    id: "i3",
    title: "Weekly review auto-generation from activity",
    description: "Use AI to draft weekly reviews from git commits, captures, mood logs, and project updates",
    status: "ready",
    tags: ["ai", "reviews", "automation"],
    source: "Chat with Asita",
    created_at: "2026-05-10T14:00:00Z",
  },
  {
    id: "i4",
    title: "Semantic search across all vault content",
    description: "Embed all markdown files and enable natural language search across the entire knowledge base",
    status: "developing",
    tags: ["search", "ai", "vault"],
    source: null,
    created_at: "2026-05-09T10:00:00Z",
  },
  {
    id: "i5",
    title: "Mood-productivity correlation dashboard",
    description: "Visualize how mood and energy patterns correlate with output quality and project velocity",
    status: "raw",
    tags: ["personal-os", "analytics"],
    source: "Weekly review",
    created_at: "2026-05-08T18:00:00Z",
  },
];

export const mockDecisions: Decision[] = [
  {
    id: "d1",
    title: "Use markdown files as primary storage layer",
    context: "Need a storage format that's portable, human-readable, and works offline. Considered SQLite-only vs markdown+SQLite hybrid.",
    outcome: "Markdown files for content, SQLite for indexes and metadata. Best of both worlds.",
    status: "decided",
    decided_at: "2026-05-10T10:00:00Z",
    tags: ["architecture", "storage"],
    created_at: "2026-05-08T10:00:00Z",
  },
  {
    id: "d2",
    title: "Next.js over Electron for v1",
    context: "Desktop app would give native file access but adds complexity. Web app is faster to build and can still work with local APIs.",
    outcome: "Ship as Next.js web app first, add Tauri/Electron wrapper later if needed.",
    status: "decided",
    decided_at: "2026-05-05T10:00:00Z",
    tags: ["architecture", "frontend"],
    created_at: "2026-05-03T10:00:00Z",
  },
  {
    id: "d3",
    title: "Agent approval gates for destructive actions",
    context: "Agents can execute tasks autonomously, but some actions (deleting files, sending messages) should require human approval.",
    outcome: "",
    status: "pending",
    decided_at: null,
    tags: ["agents", "safety"],
    created_at: "2026-05-13T10:00:00Z",
  },
  {
    id: "d4",
    title: "Consolidate all AI APIs behind unified interface",
    context: "Currently mixing OpenAI and Anthropic directly. Should we abstract behind a provider interface?",
    outcome: "",
    status: "pending",
    decided_at: null,
    tags: ["architecture", "ai"],
    created_at: "2026-05-14T08:00:00Z",
  },
];

export const mockMoodEntries: MoodEntry[] = [
  { id: "m1", date: "2026-05-14", mood: 4, energy: 3, sleep_hours: 7, notes: "Productive morning, good focus session" },
  { id: "m2", date: "2026-05-13", mood: 3, energy: 4, sleep_hours: 7.5, notes: "Meetings took up most of the day" },
  { id: "m3", date: "2026-05-12", mood: 5, energy: 5, sleep_hours: 8, notes: "Great day, shipped the capture feature" },
  { id: "m4", date: "2026-05-11", mood: 3, energy: 2, sleep_hours: 5.5, notes: "Poor sleep, low energy but pushed through" },
  { id: "m5", date: "2026-05-10", mood: 4, energy: 4, sleep_hours: 7, notes: "Architecture decisions felt clear" },
  { id: "m6", date: "2026-05-09", mood: 4, energy: 3, sleep_hours: 6.5, notes: "Steady day, some good writing" },
  { id: "m7", date: "2026-05-08", mood: 2, energy: 2, sleep_hours: 5, notes: "Scattered, too many context switches" },
];

export const mockWeeklyReviews: WeeklyReview[] = [
  {
    id: "r1",
    week_start: "2026-05-05",
    wins: [
      "Decided on markdown + SQLite storage architecture",
      "Shipped first version of capture flow",
      "Established daily mood tracking habit",
    ],
    challenges: [
      "Context switching between too many projects",
      "Sleep quality dropped mid-week",
    ],
    lessons: [
      "Batch similar work together to reduce context switching cost",
      "Sleep directly impacts next-day energy — protect it",
    ],
    next_week_focus: [
      "Build dashboard MVP",
      "Set up AI chat with knowledge base",
      "Maintain 7+ hours sleep",
    ],
    mood_avg: 3.6,
    energy_avg: 3.3,
    created_at: "2026-05-11T20:00:00Z",
  },
];

export const mockChatMessages: ChatMessage[] = [
  {
    id: "msg1",
    role: "user",
    content: "What should I focus on this week?",
    created_at: "2026-05-14T09:00:00Z",
  },
  {
    id: "msg2",
    role: "assistant",
    content: "Based on your weekly review and current project status, I'd suggest three priorities:\n\n1. **Mind OS Dashboard** — it's at 35% and has the nearest deadline. Focus on getting the core pages functional.\n\n2. **Knowledge Vault** — at only 20%, it's the foundation for AI chat. Get basic markdown storage working.\n\n3. **Personal wellness** — your sleep dropped to 5.5h on Sunday and your mood/energy dipped. Protect your sleep schedule this week.\n\nYour last review noted that batching similar work reduces context switching. Consider dedicating Mon-Wed to dashboard and Thu-Fri to vault.",
    created_at: "2026-05-14T09:00:05Z",
    actions: [
      { label: "Save as Idea", type: "save_idea" },
      { label: "Update Project", type: "update_project" },
      { label: "Add to Review", type: "add_review" },
    ],
  },
];

export const mockDashboardSummary: DashboardSummary = {
  inbox_count: 3,
  active_projects: 3,
  open_ideas: 4,
  pending_decisions: 2,
  mood_today: 4,
  energy_today: 3,
  week_focus: [
    "Build dashboard MVP",
    "Set up AI chat with knowledge base",
    "Maintain 7+ hours sleep",
  ],
};
