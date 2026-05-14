"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, Trophy, AlertTriangle, BookOpen, Target, Plus, FolderOpen, Save, Loader2 } from "lucide-react";
import type { WeeklyReview } from "@/types";
import { useToast } from "@/components/ui/Toast";
import { vault, formatReviewDoc } from "@/lib/vault-client";
import { useVaultSync } from "@/hooks/useVaultSync";

function parseReviewDoc(raw: string, frontmatter: Record<string, string>): Partial<WeeklyReview> {
  const extractList = (heading: string): string[] => {
    const regex = new RegExp(`## ${heading}\\n\\n([\\s\\S]*?)(?=\\n## |$)`);
    const match = raw.match(regex);
    if (!match) return [];
    return match[1].split("\n").map((l) => l.replace(/^- /, "").trim()).filter(Boolean);
  };

  return {
    week_start: frontmatter.week || "",
    wins: extractList("Wins"),
    challenges: extractList("Challenges"),
    lessons: extractList("Lessons"),
    next_week_focus: extractList("Next Week Focus"),
    mood_avg: parseFloat(frontmatter.mood_avg || "0"),
    energy_avg: parseFloat(frontmatter.energy_avg || "0"),
    created_at: frontmatter.created || new Date().toISOString(),
  };
}

export default function ReviewsPage() {
  const [reviews, setReviews] = useState<WeeklyReview[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [vaultReady, setVaultReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  const loadFromVault = async () => {
    setLoading(true);
    try {
      await vault.getConfig();
      setVaultReady(true);
      const { entries } = await vault.list("06_Reviews");
      const mdFiles = entries.filter((e) => e.name.endsWith(".md"));
      const loaded: WeeklyReview[] = [];
      for (const file of mdFiles) {
        try {
          const doc = await vault.read(file.path);
          const parsed = parseReviewDoc(doc.raw, doc.frontmatter);
          loaded.push({
            id: file.path,
            week_start: parsed.week_start || file.name.replace("Week_", "").replace(".md", ""),
            wins: parsed.wins || [],
            challenges: parsed.challenges || [],
            lessons: parsed.lessons || [],
            next_week_focus: parsed.next_week_focus || [],
            mood_avg: parsed.mood_avg || 0,
            energy_avg: parsed.energy_avg || 0,
            created_at: parsed.created_at || new Date().toISOString(),
          });
        } catch { /* skip */ }
      }
      loaded.sort((a, b) => b.week_start.localeCompare(a.week_start));
      setReviews(loaded);
      if (loaded.length > 0) setExpanded(loaded[0].id);
    } catch {
      // vault not configured
    } finally {
      setLoading(false);
    }
  };

  useVaultSync(loadFromVault);
  useEffect(() => { loadFromVault(); }, []);

  const addReview = () => {
    const r: WeeklyReview = {
      id: crypto.randomUUID(),
      week_start: new Date().toISOString().split("T")[0],
      wins: [],
      challenges: [],
      lessons: [],
      next_week_focus: [],
      mood_avg: 0,
      energy_avg: 0,
      created_at: new Date().toISOString(),
    };
    setReviews([r, ...reviews]);
    setExpanded(r.id);
    if (vaultReady) saveToVault(r);
    else toast.add("success", "Review created — fill it in");
  };

  const saveToVault = async (r: WeeklyReview) => {
    try {
      const md = formatReviewDoc(
        r.week_start, r.wins, r.challenges, r.lessons,
        r.next_week_focus, r.mood_avg, r.energy_avg
      );
      await vault.write(`06_Reviews/Week_${r.week_start}.md`, md);
      toast.add("success", `Saved review for ${r.week_start} to vault`);
    } catch {
      toast.add("error", "Failed to save — check vault in Settings");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold">Weekly Reviews</h1>
          <p className="text-sm text-muted mt-1">Reflect, learn, plan ahead</p>
        </div>
        <div className="flex items-center gap-2">
          {vaultReady && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-400 mr-2">
              <FolderOpen size={12} />
              Vault
            </div>
          )}
          <button
            onClick={addReview}
            className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <Plus size={14} />
            New Review
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={20} className="animate-spin text-muted" />
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-lg border border-border bg-surface overflow-hidden">
              <div className="flex items-center justify-between w-full p-4 hover:bg-surface-hover transition-colors">
                <button
                  onClick={() => setExpanded(expanded === r.id ? null : r.id)}
                  className="flex items-center gap-3 text-left flex-1 min-w-0"
                >
                  <CalendarCheck size={16} className="text-accent shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Week of {r.week_start}</p>
                    <p className="text-xs text-muted">
                      {r.wins.length} wins | {r.challenges.length} challenges | {r.lessons.length} lessons
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-3 shrink-0">
                  {vaultReady && (
                    <button
                      onClick={() => saveToVault(r)}
                      className="flex items-center gap-1 text-[10px] text-muted hover:text-accent transition-colors"
                    >
                      <Save size={10} />
                      Save
                    </button>
                  )}
                  <button
                    onClick={() => setExpanded(expanded === r.id ? null : r.id)}
                    className="text-xs text-muted hover:text-foreground transition-colors"
                  >
                    {expanded === r.id ? "Collapse" : "Expand"}
                  </button>
                </div>
              </div>

              {expanded === r.id && (
                <div className="border-t border-border p-4 space-y-4">
                  <Section icon={Trophy} iconColor="text-emerald-400" title="Wins" items={r.wins} />
                  <Section icon={AlertTriangle} iconColor="text-amber-400" title="Challenges" items={r.challenges} />
                  <Section icon={BookOpen} iconColor="text-blue-400" title="Lessons" items={r.lessons} />
                  <Section icon={Target} iconColor="text-accent" title="Next Week Focus" items={r.next_week_focus} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!loading && reviews.length === 0 && (
        <p className="text-sm text-muted text-center py-12">
          {vaultReady ? "No reviews yet. Start your first weekly review." : "Set up your vault in Settings to see reviews."}
        </p>
      )}
    </div>
  );
}

function Section({
  icon: Icon,
  iconColor,
  title,
  items,
}: {
  icon: React.ElementType;
  iconColor: string;
  title: string;
  items: string[];
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <Icon size={14} className={iconColor} />
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</h4>
      </div>
      {items.length > 0 ? (
        <ul className="space-y-1 ml-5">
          {items.map((item, i) => (
            <li key={i} className="text-sm text-foreground list-disc">{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted ml-5">Nothing yet</p>
      )}
    </div>
  );
}
