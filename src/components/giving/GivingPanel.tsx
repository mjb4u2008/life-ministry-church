"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { ZeffyPanel } from "./ZeffyPanel";
import type { PublicGivingSettings } from "@/lib/giving";

export function GivingPanel() {
  const [settings, setSettings] = useState<PublicGivingSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/giving", { cache: "no-store" });
      if (!response.ok) throw new Error("Giving unavailable");
      setSettings(await response.json());
    } catch {
      setError("Online giving couldn’t load right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  if (loading) {
    return (
      <div className="flex min-h-72 items-center justify-center">
        <LoaderCircle className="size-8 animate-spin text-[#13585b]" aria-label="Loading online giving" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-7 text-center text-red-800" role="alert">
        <p>{error}</p>
        <button className="tide-button mt-4" type="button" onClick={() => void load()}>Try again</button>
      </div>
    );
  }

  if (!settings?.configured) {
    return (
      <section className="rounded-3xl border border-[#d6e3df] bg-white p-6 sm:p-10">
        <h2 className="text-balance font-display text-3xl font-normal tracking-tight sm:text-4xl">
          Online giving is being configured.
        </h2>
        <p className="mt-4 max-w-md leading-relaxed text-[#455e60]">
          In the meantime, you can support someone in our church family by praying for them.
        </p>
        <Link className="mt-4 inline-flex min-h-12 items-center gap-3 font-semibold text-[#13585b] hover:underline" href="/community">
          Visit the prayer wall <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </section>
    );
  }

  if ("provider" in settings) {
    return (
      <section className="rounded-3xl border border-[#d6e3df] bg-white p-6 sm:p-10">
        <h2 className="font-display text-3xl font-normal tracking-tight sm:text-4xl">Make a gift</h2>
        <p className="mt-4 max-w-md leading-relaxed text-[#455e60]">
          <strong>Car Ship Global</strong> receives your gift for L.I.F.E. Ministry’s worship and care programs. Choose your amount and review the details on Stripe.
        </p>
        <a className="tide-button mt-7 w-full sm:w-auto" href={settings.paymentLink} rel="noreferrer">
          Give with Stripe <ArrowUpRight size={19} aria-hidden="true" />
        </a>
      </section>
    );
  }

  return <ZeffyPanel campaignUrl={settings.campaignUrl} embedUrl={settings.embedUrl} />;
}
