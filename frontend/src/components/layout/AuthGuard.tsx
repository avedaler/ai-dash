"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, configured } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!configured) return; // No Firebase = no auth gate
    if (!loading && !user && pathname !== "/login") {
      router.replace("/login");
    }
  }, [user, loading, configured, pathname, router]);

  // If Firebase isn't configured, skip auth entirely
  if (!configured) return <>{children}</>;

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-white text-lg font-bold">
            D
          </div>
          <Loader2 size={20} className="animate-spin text-muted" />
        </div>
      </div>
    );
  }

  if (!user && pathname !== "/login") {
    return null;
  }

  return <>{children}</>;
}
