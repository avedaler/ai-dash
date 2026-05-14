"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

export default function LoginPage() {
  const { user, loading, configured, signInWithGoogle } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/");
    }
  }, [user, loading, router]);

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Sign in failed";
      if (msg.includes("popup-closed")) {
        setError(null);
      } else {
        setError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 size={24} className="animate-spin text-muted" />
      </div>
    );
  }

  if (user) return null;

  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <div className="w-full max-w-sm mx-auto px-6">
        <div className="text-center mb-8">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-accent text-white text-xl font-bold mx-auto mb-4">
            D
          </div>
          <h1 className="text-2xl font-semibold text-foreground">Mind OS</h1>
          <p className="text-sm text-muted mt-1">Your AI-powered operating system</p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-6 space-y-4">
          {configured ? (
            <>
              <button
                onClick={handleGoogleLogin}
                disabled={signingIn}
                className="flex w-full items-center justify-center gap-3 rounded-lg border border-border bg-background px-4 py-3 text-sm font-medium text-foreground hover:bg-surface-hover hover:border-accent/30 disabled:opacity-50 transition-all"
              >
                {signingIn ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <svg width="18" height="18" viewBox="0 0 48 48">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                  </svg>
                )}
                {signingIn ? "Signing in..." : "Continue with Google"}
              </button>

              {error && (
                <p className="text-xs text-red-400 text-center">{error}</p>
              )}
            </>
          ) : (
            <div className="text-center space-y-3">
              <p className="text-sm text-muted">Firebase not configured</p>
              <p className="text-xs text-muted">
                Add your Firebase config to <code className="text-accent">.env.local</code> to enable Google login.
                See <code className="text-accent">.env.local.example</code> for the required keys.
              </p>
              <button
                onClick={() => router.push("/")}
                className="rounded-md bg-accent px-4 py-2 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
              >
                Continue without login
              </button>
            </div>
          )}
        </div>

        <p className="text-[10px] text-muted text-center mt-6">
          By signing in, you agree to use Mind OS responsibly.
        </p>
      </div>
    </div>
  );
}
