"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, LoaderCircle, Save } from "lucide-react";
import type { AdminGivingSettings, StripeGivingSettings } from "@/lib/giving";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function StripeSettings({ settings }: { settings: StripeGivingSettings }) {
  return (
    <section className="mt-8 rounded-3xl border border-[#d6e3df] bg-white p-5 sm:p-9">
      <h2 className="font-display text-3xl font-normal tracking-tight">Car Ship Global · Stripe</h2>
      {settings.configured ? <>
        <p className="mt-4 leading-relaxed text-[#455e60]">
          The Give page uses a Stripe Payment Link. Check the recipient and ministry name on Stripe before sharing it.
        </p>
        <a className="tide-button mt-6" href={settings.paymentLink} rel="noopener noreferrer" target="_blank">
          Review on Stripe <ExternalLink size={17} aria-hidden="true" />
        </a>
      </> : <p role="alert" className="mt-4 leading-relaxed text-red-800">
        Online giving is paused. The Stripe link is missing or invalid.
      </p>}
      <p className="mt-5 border-t border-[#d6e3df] pt-5 text-sm leading-relaxed text-[#455e60]">
        Only the site owner can change this link in the hosting settings. Use the original live payment link without extra parameters.
      </p>
    </section>
  );
}

export function GivingSettings({ token, logout }: { token: string; logout: () => void }) {
  const [settings, setSettings] = useState<AdminGivingSettings | null>(null);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/giving?admin=1", { cache: "no-store", headers: { Authorization: `Bearer ${token}` } });
      if (response.status === 401 || response.status === 403) { logout(); return; }
      if (!response.ok) throw new Error("Unable to load giving settings");
      const payload = await response.json() as AdminGivingSettings;
      setSettings(payload); setUrl("zeffyCampaignUrl" in payload ? payload.zeffyCampaignUrl : "");
    } catch { setError("Giving settings could not be loaded."); }
    finally { setLoading(false); }
  }, [logout, token]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, [load]);

  const save = async () => {
    if (!settings || "provider" in settings) return;
    setSaving(true); setError(""); setSuccess("");
    try {
      const response = await fetch("/api/giving", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ expectedRevision: settings.revision, zeffyCampaignUrl: url }),
      });
      if (response.status === 401 || response.status === 403) { logout(); return; }
      const payload = await response.json();
      if (!response.ok) throw new Error(response.status === 409 ? "Giving settings changed. Reload before saving." : payload.error || "Save failed");
      setSettings(payload); setUrl(payload.zeffyCampaignUrl); setSuccess(payload.zeffyCampaignUrl ? "Zeffy giving is live on the Give page." : "Online giving is now hidden until a Zeffy link is added.");
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "Giving settings could not be saved."); }
    finally { setSaving(false); }
  };

  return (
    <div className="tide-page pb-24 pt-28 [--input:#b0c7c2] [--ring:#13585b] md:pt-32">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="font-display text-4xl font-normal tracking-tight sm:text-5xl">Online Giving</h1><Button className="min-h-11 rounded-full px-5" onClick={logout} variant="outline">Sign out</Button></div>
        {loading ? <div className="flex min-h-64 items-center justify-center"><LoaderCircle className="size-8 animate-spin text-[#13585b]" /></div>
          : !settings ? <div className="mt-8 rounded-2xl bg-red-50 p-7 text-center text-red-800"><p>{error}</p><Button className="mt-4 min-h-11" onClick={() => void load()} variant="outline">Try again</Button></div>
          : "provider" in settings ? <StripeSettings settings={settings} />
          : <section className="mt-8 rounded-3xl border border-[#d6e3df] bg-white p-5 sm:p-9">
            {!settings.zeffyCampaignUrl && <div className="mb-7 border-b border-[#d6e3df] pb-7">
              <h2 className="font-display text-3xl font-normal tracking-tight">Stripe setup pending</h2>
              <p className="mt-3 leading-relaxed text-[#455e60]">Online giving is off. The site owner can add a live Stripe Payment Link in the hosting settings once Car Ship Global confirms responsibility for the ministry’s charitable work.</p>
            </div>}
            <h2 className="font-display text-3xl font-normal tracking-tight">Connect the Zeffy donation form</h2>
            <ol className="mt-5 list-decimal space-y-2 pl-5 font-body text-base marker:text-[#13585b] leading-relaxed text-[#455e60]"><li>Open the campaign in Zeffy.</li><li>Choose Share, then copy the direct donation-form link.</li><li>Paste it below and save.</li></ol>
            <label className="mt-7 block font-body text-base font-semibold">Zeffy donation-form URL
              <Input className="mt-2 h-12 rounded-xl px-3 font-normal md:text-base" onChange={(event) => setUrl(event.target.value)} placeholder="https://www.zeffy.com/en-US/donation-form/..." type="url" value={url} />
            </label>
            <p className="mt-2 text-sm text-[#455e60]">Only HTTPS donation links on zeffy.com are accepted. Clear the field to hide online giving.</p>
            {error && <div className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700" aria-live="polite">{error}{error.includes("Reload") && <Button className="mt-3 block min-h-11 rounded-full px-4" onClick={() => void load()} variant="outline">Reload latest</Button>}</div>}
            {success && <p className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700" role="status">{success}</p>}
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button className="tide-button text-base" disabled={saving} onClick={() => void save()}><Save className="size-4" /> {saving ? "Saving…" : "Save giving settings"}</Button>
              {settings.zeffyCampaignUrl && <Button className="min-h-13 rounded-full px-4" nativeButton={false} render={<a href={settings.zeffyCampaignUrl} rel="noopener noreferrer" target="_blank" />} variant="outline">Open Zeffy form <ExternalLink className="size-4" /></Button>}
            </div>
          </section>}
      </div>
    </div>
  );
}
