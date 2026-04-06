"use client";

import { create } from "zustand";
import { api, setToken, clearToken } from "@/lib/api";
import type { User } from "@/types";

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
  fetchUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true,

  login: async (email, password) => {
    const data = await api.post<{ access_token: string }>("/api/auth/login", {
      email,
      password,
    });
    setToken(data.access_token);
    const user = await api.get<User>("/api/auth/me");
    set({ user });
  },

  register: async (email, password, name) => {
    const data = await api.post<{ access_token: string }>(
      "/api/auth/register",
      { email, password, name }
    );
    setToken(data.access_token);
    const user = await api.get<User>("/api/auth/me");
    set({ user });
  },

  logout: () => {
    clearToken();
    set({ user: null });
  },

  fetchUser: async () => {
    try {
      const user = await api.get<User>("/api/auth/me");
      set({ user, loading: false });
    } catch {
      set({ user: null, loading: false });
    }
  },
}));
