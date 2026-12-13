"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminTokenExpiresAt } from "@/lib/admin-token-client";

export interface AdminSessionValue {
  token: string;
  logout: () => void;
}

export function AdminSession({
  children,
}: {
  children: (session: AdminSessionValue) => ReactNode;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      const savedToken = localStorage.getItem("admin_token");
      if (!savedToken) {
        setLoading(false);
        return;
      }
      try {
        const response = await fetch("/api/auth", {
          headers: { Authorization: `Bearer ${savedToken}` },
        });
        if (response.ok) setToken(savedToken);
        else localStorage.removeItem("admin_token");
      } catch {
        localStorage.removeItem("admin_token");
      } finally {
        setLoading(false);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const login = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = await response.json();
      if (!response.ok || typeof payload.token !== "string") {
        setError(payload.error || "Unable to sign in.");
        return;
      }
      localStorage.setItem("admin_token", payload.token);
      setToken(payload.token);
      setPassword("");
    } catch {
      setError("Connection error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const logout = useCallback(() => {
    localStorage.removeItem("admin_token");
    setToken(null);
  }, []);

  useEffect(() => {
    if (!token) return;
    const expiresAt = adminTokenExpiresAt(token);
    if (!expiresAt || expiresAt <= Date.now()) {
      const timer = window.setTimeout(logout, 0);
      return () => window.clearTimeout(timer);
    }
    const expiryTimer = window.setTimeout(logout, expiresAt - Date.now());
    const checkVisibility = () => {
      if (document.visibilityState === "visible" && Date.now() >= expiresAt) logout();
    };
    document.addEventListener("visibilitychange", checkVisibility);
    window.addEventListener("focus", checkVisibility);
    return () => {
      window.clearTimeout(expiryTimer);
      document.removeEventListener("visibilitychange", checkVisibility);
      window.removeEventListener("focus", checkVisibility);
    };
  }, [logout, token]);

  if (loading) return <LoadingAdmin />;
  if (!token) {
    return <AdminLogin error={error} password={password} setPassword={setPassword} submitting={submitting} login={login} />;
  }

  return children({ token, logout });
}

export function LoadingAdmin() {
  return (
    <div className="tide-page flex items-center justify-center pt-20">
      <LoaderCircle className="size-8 animate-spin text-[#13585b]" aria-label="Loading admin" />
    </div>
  );
}

export function AdminLogin({
  login,
  password,
  setPassword,
  submitting,
  error,
}: {
  login: (event: React.FormEvent) => void;
  password: string;
  setPassword: (value: string) => void;
  submitting: boolean;
  error: string;
}) {
  return (
    <div className="tide-page relative isolate flex items-center bg-[#102c34] px-5 pt-28 pb-12">
      <Image
        src="/images/wednesday.webp"
        alt=""
        fill
        sizes="(max-aspect-ratio: 3/2) 165vh, 100vw"
        className="-z-10 object-cover object-[72%_center]"
      />
      <div className="mx-auto w-full max-w-6xl">
        <section className="mx-auto max-w-md rounded-3xl bg-white p-6 sm:p-10 md:ml-0">
          <h1 className="font-display text-[clamp(1.875rem,9vw,3rem)] font-normal tracking-tight">Ministry Admin</h1>
          <p className="mt-2 text-[#455e60]">Sign in to prepare this week’s gatherings.</p>
          <form className="mt-8 space-y-5" onSubmit={login}>
            <label className="block font-semibold">
              Admin password
              <Input
                autoComplete="current-password"
                className="mt-2 h-13 rounded-xl border-[#b0c7c2] px-4 text-base font-normal md:text-base"
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Password"
                type="password"
                value={password}
              />
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
            <Button
              className="tide-button w-full"
              disabled={!password || submitting}
              type="submit"
            >
              {submitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}
