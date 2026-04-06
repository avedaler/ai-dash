"use client";

import { useState } from "react";
import { User, Palette, Bell, Shield } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useAuthStore } from "@/stores/authStore";
import { api } from "@/lib/api";

function Toggle({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className={`flex h-6 w-10 items-center rounded-full p-0.5 transition-colors ${
        enabled ? "bg-accent" : "bg-zinc-600"
      }`}
    >
      <div
        className={`h-5 w-5 rounded-full bg-white transition-transform ${
          enabled ? "translate-x-4" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export default function SettingsPage() {
  const { user } = useAuthStore();
  const toast = useToast();

  const [name, setName] = useState(user?.name || "");
  const [darkMode, setDarkMode] = useState(true);
  const [notifs, setNotifs] = useState({
    signals: true,
    approvals: true,
    tasks: true,
    errors: true,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [passwords, setPasswords] = useState({
    current: "",
    newPassword: "",
    confirm: "",
  });

  const saveName = async () => {
    try {
      await api.patch("/api/auth/me", { name });
      useAuthStore.setState((s) => ({
        user: s.user ? { ...s.user, name } : null,
      }));
      toast.add("success", "Profile name updated");
    } catch {
      toast.add("error", "Failed to update name");
    }
  };

  const toggleNotif = (key: keyof typeof notifs) => {
    setNotifs((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      toast.add("info", `${key.charAt(0).toUpperCase() + key.slice(1)} notifications ${updated[key] ? "enabled" : "disabled"}`);
      return updated;
    });
  };

  const changePassword = async () => {
    if (passwords.newPassword !== passwords.confirm) {
      toast.add("error", "Passwords do not match");
      return;
    }
    if (passwords.newPassword.length < 6) {
      toast.add("error", "Password must be at least 6 characters");
      return;
    }
    try {
      await api.post("/api/auth/change-password", {
        current_password: passwords.current,
        new_password: passwords.newPassword,
      });
      toast.add("success", "Password updated successfully");
      setShowPassword(false);
      setPasswords({ current: "", newPassword: "", confirm: "" });
    } catch (err) {
      toast.add("error", err instanceof Error ? err.message : "Failed to change password");
    }
  };

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Settings"
        description="Manage your account and platform preferences"
      />

      <div className="space-y-6">
        {/* Profile */}
        <section className="rounded-lg border border-border bg-surface p-5">
          <div className="flex items-center gap-3 mb-4">
            <User size={18} className="text-muted" />
            <h2 className="text-sm font-semibold">Profile</h2>
          </div>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted">Name</label>
              <div className="flex gap-2 mt-1">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:ring-1 focus:ring-accent"
                />
                <button
                  onClick={saveName}
                  disabled={name === user?.name}
                  className="rounded-md bg-accent px-3 py-2 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-40 transition-colors"
                >
                  Save
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs text-muted">Email</label>
              <input
                type="email"
                defaultValue={user?.email || ""}
                disabled
                className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-muted"
              />
            </div>
          </div>
        </section>

        {/* Appearance */}
        <section className="rounded-lg border border-border bg-surface p-5">
          <div className="flex items-center gap-3 mb-4">
            <Palette size={18} className="text-muted" />
            <h2 className="text-sm font-semibold">Appearance</h2>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm">Dark Mode</p>
              <p className="text-xs text-muted">
                {darkMode ? "Dark theme active" : "Light theme active"}
              </p>
            </div>
            <Toggle
              enabled={darkMode}
              onToggle={() => {
                setDarkMode(!darkMode);
                toast.add("info", `Switched to ${!darkMode ? "dark" : "light"} mode`);
              }}
            />
          </div>
        </section>

        {/* Notifications */}
        <section className="rounded-lg border border-border bg-surface p-5">
          <div className="flex items-center gap-3 mb-4">
            <Bell size={18} className="text-muted" />
            <h2 className="text-sm font-semibold">Notifications</h2>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm">Signal alerts</span>
              <Toggle enabled={notifs.signals} onToggle={() => toggleNotif("signals")} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Approval requests</span>
              <Toggle enabled={notifs.approvals} onToggle={() => toggleNotif("approvals")} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Task updates</span>
              <Toggle enabled={notifs.tasks} onToggle={() => toggleNotif("tasks")} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Agent errors</span>
              <Toggle enabled={notifs.errors} onToggle={() => toggleNotif("errors")} />
            </div>
          </div>
        </section>

        {/* Security */}
        <section className="rounded-lg border border-border bg-surface p-5">
          <div className="flex items-center gap-3 mb-4">
            <Shield size={18} className="text-muted" />
            <h2 className="text-sm font-semibold">Security</h2>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm">Change Password</p>
              <p className="text-xs text-muted">Update your account password</p>
            </div>
            <button
              onClick={() => setShowPassword(true)}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover hover:text-foreground transition-colors"
            >
              Update
            </button>
          </div>
        </section>
      </div>

      {/* Change Password Modal */}
      <Modal
        open={showPassword}
        onClose={() => setShowPassword(false)}
        title="Change Password"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Current Password</label>
            <input
              type="password"
              value={passwords.current}
              onChange={(e) =>
                setPasswords({ ...passwords, current: e.target.value })
              }
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:ring-1 focus:ring-accent"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted">New Password</label>
            <input
              type="password"
              value={passwords.newPassword}
              onChange={(e) =>
                setPasswords({ ...passwords, newPassword: e.target.value })
              }
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted">Confirm New Password</label>
            <input
              type="password"
              value={passwords.confirm}
              onChange={(e) =>
                setPasswords({ ...passwords, confirm: e.target.value })
              }
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={() => setShowPassword(false)}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-surface-hover"
            >
              Cancel
            </button>
            <button
              onClick={changePassword}
              disabled={
                !passwords.current || !passwords.newPassword || !passwords.confirm
              }
              className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-40"
            >
              Update Password
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
