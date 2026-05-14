"use client";

import { useState } from "react";
import { Heart, Moon, Zap, Plus } from "lucide-react";
import { mockMoodEntries } from "@/lib/mock-data";
import type { MoodEntry } from "@/types";
import { useToast } from "@/components/ui/Toast";

const moodEmoji = (v: number) => ["", "😔", "😐", "🙂", "😊", "🔥"][v] || "";
const energyBar = (v: number) => Array.from({ length: 5 }, (_, i) => i < v);

export default function PersonalOSPage() {
  const [entries, setEntries] = useState<MoodEntry[]>(mockMoodEntries);
  const [showForm, setShowForm] = useState(false);
  const [mood, setMood] = useState(3);
  const [energy, setEnergy] = useState(3);
  const [sleep, setSleep] = useState("7");
  const [notes, setNotes] = useState("");
  const toast = useToast();

  const addEntry = () => {
    const entry: MoodEntry = {
      id: crypto.randomUUID(),
      date: new Date().toISOString().split("T")[0],
      mood: mood as MoodEntry["mood"],
      energy: energy as MoodEntry["energy"],
      sleep_hours: parseFloat(sleep) || 7,
      notes,
    };
    setEntries([entry, ...entries]);
    setShowForm(false);
    setNotes("");
    toast.add("success", "Entry logged");
  };

  const avgMood = entries.length ? (entries.reduce((s, e) => s + e.mood, 0) / entries.length).toFixed(1) : "—";
  const avgEnergy = entries.length ? (entries.reduce((s, e) => s + e.energy, 0) / entries.length).toFixed(1) : "—";
  const avgSleep = entries.length ? (entries.reduce((s, e) => s + e.sleep_hours, 0) / entries.length).toFixed(1) : "—";

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold">Personal OS</h1>
          <p className="text-sm text-muted mt-1">Track mood, energy, and sleep</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
        >
          <Plus size={14} />
          Log Today
        </button>
      </div>

      {/* Averages */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-lg border border-border bg-surface p-4 text-center">
          <Heart size={16} className="mx-auto text-pink-400 mb-2" />
          <p className="text-2xl font-semibold">{avgMood}</p>
          <p className="text-xs text-muted">Avg Mood</p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4 text-center">
          <Zap size={16} className="mx-auto text-amber-400 mb-2" />
          <p className="text-2xl font-semibold">{avgEnergy}</p>
          <p className="text-xs text-muted">Avg Energy</p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4 text-center">
          <Moon size={16} className="mx-auto text-blue-400 mb-2" />
          <p className="text-2xl font-semibold">{avgSleep}h</p>
          <p className="text-xs text-muted">Avg Sleep</p>
        </div>
      </div>

      {/* Log form */}
      {showForm && (
        <div className="rounded-lg border border-accent/30 bg-surface p-4 space-y-4">
          <h3 className="text-sm font-medium">Log Entry</h3>

          <div>
            <label className="text-xs text-muted block mb-2">Mood</label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((v) => (
                <button
                  key={v}
                  onClick={() => setMood(v)}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg text-lg transition-colors ${
                    mood === v ? "bg-accent/15 ring-1 ring-accent" : "bg-surface-hover hover:bg-surface-hover"
                  }`}
                >
                  {moodEmoji(v)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-muted block mb-2">Energy</label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((v) => (
                <button
                  key={v}
                  onClick={() => setEnergy(v)}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg text-xs font-medium transition-colors ${
                    energy === v ? "bg-accent/15 ring-1 ring-accent text-accent" : "bg-surface-hover text-muted hover:text-foreground"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-muted block mb-2">Sleep (hours)</label>
            <input
              type="number"
              value={sleep}
              onChange={(e) => setSleep(e.target.value)}
              min="0"
              max="24"
              step="0.5"
              className="w-24 rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="text-xs text-muted block mb-2">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="How was your day?"
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent placeholder:text-muted"
            />
          </div>

          <button
            onClick={addEntry}
            className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
          >
            Save Entry
          </button>
        </div>
      )}

      {/* History */}
      <div>
        <h2 className="text-sm font-medium text-muted mb-3">History</h2>
        <div className="space-y-2">
          {entries.map((e) => (
            <div key={e.id} className="flex items-center gap-4 rounded-lg border border-border bg-surface p-3">
              <span className="text-xs text-muted w-20 shrink-0">{e.date}</span>
              <span className="text-lg w-8">{moodEmoji(e.mood)}</span>
              <div className="flex items-center gap-0.5 w-20">
                {energyBar(e.energy).map((filled, i) => (
                  <div
                    key={i}
                    className={`h-2 w-3 rounded-sm ${filled ? "bg-amber-400" : "bg-surface-hover"}`}
                  />
                ))}
              </div>
              <span className="text-xs text-muted w-12">{e.sleep_hours}h</span>
              <span className="text-xs text-muted flex-1 truncate">{e.notes}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
