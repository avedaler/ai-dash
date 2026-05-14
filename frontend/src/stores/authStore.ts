"use client";

import { create } from "zustand";

interface AuthState {
  user: { id: string; name: string } | null;
}

export const useAuthStore = create<AuthState>(() => ({
  user: { id: "1", name: "Daler" },
}));
