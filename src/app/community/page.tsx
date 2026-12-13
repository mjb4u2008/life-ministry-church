"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { Heart, BookOpen, Send, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/* ─────────────────────────────────────────────
   Types
   ───────────────────────────────────────────── */
interface PrayerRequest {
  id: string;
  name: string;
  request: string;
  prayerCount: number;
  createdAt: string;
  isAnonymous: boolean;
}

interface Testimony {
  id: string;
  name: string;
  text: string;
  isAnonymous: boolean;
  blessedCount: number;
  createdAt: string;
  approved: boolean;
}

/* ─────────────────────────────────────────────
   Time Formatter
   ───────────────────────────────────────────── */
function formatTimeAgo(dateString: string): string {
  if (!dateString) return "Recently";

  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "Recently";

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMins < 1) {
    return "Just now";
  } else if (diffMins < 60) {
    return `${diffMins} ${diffMins === 1 ? "minute" : "minutes"} ago`;
  } else if (diffHours < 24) {
    return `${diffHours} ${diffHours === 1 ? "hour" : "hours"} ago`;
  } else if (diffDays === 1) {
    return "Yesterday";
  } else if (diffDays < 7) {
    return `${diffDays} days ago`;
  } else {
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  }
}

/* ─────────────────────────────────────────────
   Community Page
   ───────────────────────────────────────────── */
export default function CommunityPage() {
  const params = useSearchParams();
  const activeTab = params.get("tab") === "testimonies" ? "testimonies" : "prayers";

  function selectTab(tab: "prayers" | "testimonies") {
    const url = new URL(window.location.href);
    if (tab === "prayers") url.searchParams.delete("tab");
    else url.searchParams.set("tab", tab);
    window.history.replaceState(null, "", url);
  }

  // Prayer state
  const [prayers, setPrayers] = useState<PrayerRequest[]>([]);
  const [prayedIds, setPrayedIds] = useState<Set<string>>(new Set());
  const [loadingPrayers, setLoadingPrayers] = useState(true);
  const [failedPrayers, setFailedPrayers] = useState(false);
  const [prayerName, setPrayerName] = useState("");
  const [prayerRequest, setPrayerRequest] = useState("");
  const [prayerAnonymous, setPrayerAnonymous] = useState(false);
  const [prayerSharePublic, setPrayerSharePublic] = useState(false);
  const [prayerContactPermission, setPrayerContactPermission] = useState(false);
  const [prayerEmail, setPrayerEmail] = useState("");
  const [prayerWebsite, setPrayerWebsite] = useState("");
  const [prayerSubmitting, setPrayerSubmitting] = useState(false);
  const [prayerDialogOpen, setPrayerDialogOpen] = useState(false);
  const [prayerError, setPrayerError] = useState("");

  // Testimony state
  const [testimonies, setTestimonies] = useState<Testimony[]>([]);
  const [blessedIds, setBlessedIds] = useState<Set<string>>(new Set());
  const [loadingTestimonies, setLoadingTestimonies] = useState(true);
  const [failedTestimonies, setFailedTestimonies] = useState(false);
  const [testimonyName, setTestimonyName] = useState("");
  const [testimonyText, setTestimonyText] = useState("");
  const [testimonyAnonymous, setTestimonyAnonymous] = useState(false);
  const [testimonySubmitting, setTestimonySubmitting] = useState(false);
  const [testimonyDialogOpen, setTestimonyDialogOpen] = useState(false);
  const [testimonyError, setTestimonyError] = useState("");

  // Celebration overlays
  const [showPrayerCelebration, setShowPrayerCelebration] = useState(false);
  const [showTestimonyCelebration, setShowTestimonyCelebration] = useState(false);

  // Button pop animation tracking
  const [poppingPrayId, setPoppingPrayId] = useState<string | null>(null);
  const [poppingBlessedId, setPoppingBlessedId] = useState<string | null>(null);
  const [floatingPrayId, setFloatingPrayId] = useState<string | null>(null);
  const [floatingBlessedId, setFloatingBlessedId] = useState<string | null>(null);

  // Stable random positions for celebration hearts (avoids hydration mismatch)
  const [heartPositions, setHeartPositions] = useState<number[]>([]);
  const [heartDelays, setHeartDelays] = useState<number[]>([]);
  const [burstParticles, setBurstParticles] = useState<
    { tx: number; ty: number; tx2: number; ty2: number; color: string; size: number }[]
  >([]);

  const generateHeartPositions = useCallback(() => {
    setHeartPositions(
      Array.from({ length: 10 }, () => 20 + Math.random() * 60)
    );
    setHeartDelays(Array.from({ length: 10 }, (_, i) => i * 0.15));
  }, []);

  const generateBurstParticles = useCallback(() => {
    const colors = ["#13585b", "#f2c58a", "#0d4446", "#81b4a5", "#102c34"];
    setBurstParticles(Array.from({ length: 18 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const distance = 80 + Math.random() * 120;
      const distance2 = distance + 40 + Math.random() * 60;
      return {
        tx: Math.cos(angle) * distance,
        ty: Math.sin(angle) * distance,
        tx2: Math.cos(angle) * distance2,
        ty2: Math.sin(angle) * distance2,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 8 + Math.random() * 8,
      };
    }));
  }, []);

  // Load persisted IDs from localStorage
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const storedPrayed = localStorage.getItem("prayedIds");
      if (storedPrayed) {
        setPrayedIds(new Set(JSON.parse(storedPrayed)));
      }
      const storedBlessed = localStorage.getItem("blessedIds");
      if (storedBlessed) {
        setBlessedIds(new Set(JSON.parse(storedBlessed)));
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  // Fetch prayers
  useEffect(() => {
    async function fetchPrayers() {
      try {
        const res = await fetch("/api/prayers");
        if (!res.ok) throw new Error("Could not load prayers");
        const data = await res.json();
        setPrayers(data.prayers || []);
      } catch {
        setFailedPrayers(true);
      }
      setLoadingPrayers(false);
    }
    fetchPrayers();
  }, []);

  // Fetch testimonies
  useEffect(() => {
    async function fetchTestimonies() {
      try {
        const res = await fetch("/api/testimonies");
        if (!res.ok) throw new Error("Could not load testimonies");
        const data = await res.json();
        setTestimonies(data.testimonies || []);
      } catch {
        setFailedTestimonies(true);
      }
      setLoadingTestimonies(false);
    }
    fetchTestimonies();
  }, []);

  // Submit prayer
  const handlePrayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prayerRequest.trim()) return;

    setPrayerSubmitting(true);
    setPrayerError("");

    try {
      const res = await fetch("/api/prayers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: prayerAnonymous ? "Anonymous" : prayerName || "Anonymous",
          request: prayerRequest.trim(),
          isAnonymous: prayerAnonymous,
          sharePublic: prayerSharePublic,
          contactPermission: prayerContactPermission,
          email: prayerContactPermission && prayerEmail ? prayerEmail : undefined,
          preferredContact: prayerContactPermission && prayerEmail ? "email" : undefined,
          website: prayerWebsite,
        }),
      });

      if (res.ok) {
        setPrayerName("");
        setPrayerRequest("");
        setPrayerAnonymous(false);
        setPrayerSharePublic(false);
        setPrayerContactPermission(false);
        setPrayerEmail("");
        setPrayerWebsite("");
        setPrayerDialogOpen(false);
        // Trigger celebration
        generateHeartPositions();
        setShowPrayerCelebration(true);
        setTimeout(() => setShowPrayerCelebration(false), 3000);
      } else {
        const data = await res.json();
        setPrayerError(data.error || "Failed to submit prayer request");
      }
    } catch {
      setPrayerError("Connection error. Please try again.");
    }

    setPrayerSubmitting(false);
  };

  // Submit testimony
  const handleTestimonySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testimonyText.trim()) return;

    setTestimonySubmitting(true);
    setTestimonyError("");

    try {
      const res = await fetch("/api/testimonies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: testimonyAnonymous
            ? "Anonymous"
            : testimonyName || "Anonymous",
          text: testimonyText.trim(),
          isAnonymous: testimonyAnonymous,
        }),
      });

      if (res.ok) {
        const newTestimony = await res.json();
        // Optimistic update — show immediately with pending badge
        setTestimonies([newTestimony, ...testimonies]);
        setTestimonyName("");
        setTestimonyText("");
        setTestimonyAnonymous(false);
        setTestimonyDialogOpen(false);
        // Trigger celebration
        generateBurstParticles();
        setShowTestimonyCelebration(true);
        setTimeout(() => setShowTestimonyCelebration(false), 3500);
      } else {
        const data = await res.json();
        setTestimonyError(data.error || "Failed to submit testimony");
      }
    } catch {
      setTestimonyError("Connection error. Please try again.");
    }

    setTestimonySubmitting(false);
  };

  // Pray for someone
  const handlePray = async (id: string) => {
    if (prayedIds.has(id)) return;

    const newPrayedIds = new Set(prayedIds);
    newPrayedIds.add(id);
    setPrayedIds(newPrayedIds);
    localStorage.setItem("prayedIds", JSON.stringify([...newPrayedIds]));

    setPrayers(
      prayers.map((prayer) =>
        prayer.id === id
          ? { ...prayer, prayerCount: prayer.prayerCount + 1 }
          : prayer
      )
    );

    // Trigger pop + float animation
    setPoppingPrayId(id);
    setFloatingPrayId(id);
    setTimeout(() => setPoppingPrayId(null), 400);
    setTimeout(() => setFloatingPrayId(null), 700);

    try {
      await fetch("/api/prayers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, increment: true }),
      });
    } catch (error) {
      console.error("Failed to update prayer count:", error);
    }
  };

  // Blessed by testimony
  const handleBlessed = async (id: string) => {
    if (blessedIds.has(id)) return;

    const newBlessedIds = new Set(blessedIds);
    newBlessedIds.add(id);
    setBlessedIds(newBlessedIds);
    localStorage.setItem("blessedIds", JSON.stringify([...newBlessedIds]));

    setTestimonies(
      testimonies.map((testimony) =>
        testimony.id === id
          ? { ...testimony, blessedCount: testimony.blessedCount + 1 }
          : testimony
      )
    );

    // Trigger pop + float animation
    setPoppingBlessedId(id);
    setFloatingBlessedId(id);
    setTimeout(() => setPoppingBlessedId(null), 400);
    setTimeout(() => setFloatingBlessedId(null), 700);

    try {
      await fetch("/api/testimonies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, increment: true }),
      });
    } catch (error) {
      console.error("Failed to update blessed count:", error);
    }
  };

  return (
    <div className="tide-page">
      <header className="tide-intro">
        <h1>Prayer &amp; care</h1>
        <p>Ask Pastor Mike for prayer, pray for someone in our church family, or share how God has been at work in your life.</p>
        <div role="group" aria-label="Community wall" className="mt-7 inline-flex max-w-full rounded-full border border-white/30 bg-[#102c34]/60 p-1">
          {(["prayers", "testimonies"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={activeTab === tab}
              onClick={() => selectTab(tab)}
              className="flex min-h-11 items-center justify-center gap-2 rounded-full px-2 min-[360px]:px-3 text-sm font-semibold text-white transition-colors hover:bg-white/15 aria-pressed:bg-white aria-pressed:text-[#102c34] sm:px-6"
            >
              {tab === "prayers" ? (
                <><Heart className="hidden size-4 sm:block" /> Prayer Requests</>
              ) : (
                <><BookOpen className="hidden size-4 sm:block" /> Testimonies</>
              )}
            </button>
          ))}
        </div>
      </header>

      <section className="py-12 md:py-16">
        <div className="tide-wrap [overflow-wrap:anywhere]">
          {/* ─── PRAYER REQUESTS TAB ─── */}
          {activeTab === "prayers" && (
            <div className="max-w-4xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-10">
                <h2
                  className="text-4xl font-normal tracking-tight md:text-5xl font-display"
                >
                  Community Prayers
                </h2>

                <Dialog
                  open={prayerDialogOpen}
                  onOpenChange={setPrayerDialogOpen}
                >
                  <DialogTrigger
                    render={
                      <Button className="bg-[#13585b] hover:bg-[#0d4446] text-white h-12 px-6 rounded-full cursor-pointer" />
                    }
                  >
                    <Plus className="size-4 mr-2" />
                    Submit Request
                  </DialogTrigger>
                  <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl bg-white p-5 text-[#102c34] accent-[#13585b] sm:max-w-lg sm:p-8">
                    <DialogHeader>
                      <DialogTitle
                        className="pr-5 text-3xl font-normal tracking-tight font-display"
                      >
                        Share Your Request
                      </DialogTitle>
                    </DialogHeader>

                    <form
                      onSubmit={handlePrayerSubmit}
                      className="space-y-5 mt-4"
                    >
                      <div>
                        <label
                          htmlFor="prayer-name"
                          className="block text-sm font-body font-semibold mb-2 text-[#455e60]"
                        >
                          Your Name (optional)
                        </label>
                        <Input
                          id="prayer-name"
                          type="text"
                          value={prayerName}
                          onChange={(e) => setPrayerName(e.target.value)}
                          disabled={prayerAnonymous}
                          placeholder="Enter your name..."
                          className="h-12 border-[#b0c7c2] focus-visible:border-[#13585b] focus-visible:ring-[#13585b]/20 rounded-lg font-body text-[#102c34] px-4"
                        />
                      </div>

                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          id="prayer-anonymous"
                          checked={prayerAnonymous}
                          onChange={(e) =>
                            setPrayerAnonymous(e.target.checked)
                          }
                          className="w-5 h-5 shrink-0 rounded border-[#b0c7c2] text-[#13585b] focus:ring-[#13585b]"
                        />
                        <label
                          htmlFor="prayer-anonymous"
                          className="font-body text-sm text-[#455e60]"
                        >
                          Show me as Anonymous if this is approved for the public wall
                        </label>
                      </div>

                      <fieldset className="rounded-xl border border-[#b0c7c2] p-4">
                        <legend className="px-1 text-sm font-body font-semibold text-[#455e60]">Who may see this?</legend>
                        <label className="mt-2 flex min-h-11 items-start gap-3 font-body text-sm text-[#102c34]">
                          <input checked={!prayerSharePublic} className="mt-0.5 size-5 shrink-0" name="prayer-visibility" onChange={() => setPrayerSharePublic(false)} type="radio" />
                          <span><strong className="block">Pastor only</strong><span className="text-[#455e60]">Private in the pastoral care inbox.</span></span>
                        </label>
                        <label className="mt-3 flex min-h-11 items-start gap-3 font-body text-sm text-[#102c34]">
                          <input checked={prayerSharePublic} className="mt-0.5 size-5 shrink-0" name="prayer-visibility" onChange={() => setPrayerSharePublic(true)} type="radio" />
                          <span><strong className="block">Request public sharing</strong><span className="text-[#455e60]">Pastor Mike must review and approve it first.</span></span>
                        </label>
                      </fieldset>

                      <div>
                        <label
                          htmlFor="prayer-request"
                          className="block text-sm font-body font-semibold mb-2 text-[#455e60]"
                        >
                          Prayer Request
                        </label>
                        <Textarea
                          id="prayer-request"
                          value={prayerRequest}
                          onChange={(e) => setPrayerRequest(e.target.value)}
                          placeholder="Share what's on your heart..."
                          rows={4}
                          className="border-[#b0c7c2] focus-visible:border-[#13585b] focus-visible:ring-[#13585b]/20 rounded-lg font-body text-[#102c34] px-4 py-3 resize-none"
                          required
                        />
                      </div>

                      <label className="flex min-h-11 items-start gap-3 rounded-xl bg-[#e4eeeb] p-4 font-body text-sm text-[#102c34]">
                        <input checked={prayerContactPermission} className="mt-0.5 size-5 shrink-0" onChange={(event) => setPrayerContactPermission(event.target.checked)} type="checkbox" />
                        Pastor Mike may follow up with me by email.
                      </label>
                      {prayerContactPermission && (
                        <label className="block text-sm font-body font-semibold text-[#455e60]">Email for private follow-up
                          <Input className="mt-2 h-12 px-4 text-base normal-case tracking-normal" onChange={(event) => setPrayerEmail(event.target.value)} required type="email" value={prayerEmail} />
                        </label>
                      )}
                      <label className="hidden" aria-hidden="true">Website
                        <Input autoComplete="off" onChange={(event) => setPrayerWebsite(event.target.value)} tabIndex={-1} value={prayerWebsite} />
                      </label>

                      <p className="font-body text-xs leading-relaxed text-[#455e60]">This form is not monitored as an emergency or crisis service. If anyone is in immediate danger, contact local emergency services.</p>

                      {prayerError && (
                        <p role="alert" className="text-red-700 text-sm text-center font-body font-medium">
                          {prayerError}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-3">
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1 h-12 border-[#b0c7c2] text-[#455e60] hover:border-[#13585b] hover:text-[#13585b] font-body font-semibold text-sm rounded-full cursor-pointer"
                          onClick={() => setPrayerDialogOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          disabled={!prayerRequest.trim() || prayerSubmitting}
                          className="flex-1 h-12 bg-[#13585b] hover:bg-[#0d4446] text-white font-body font-semibold text-sm rounded-full cursor-pointer disabled:opacity-50"
                        >
                          {prayerSubmitting ? (
                            <span className="flex items-center gap-2">
                              <svg
                                className="animate-spin h-4 w-4"
                                fill="none"
                                viewBox="0 0 24 24"
                              >
                                <circle
                                  className="opacity-25"
                                  cx="12"
                                  cy="12"
                                  r="10"
                                  stroke="currentColor"
                                  strokeWidth="4"
                                />
                                <path
                                  className="opacity-75"
                                  fill="currentColor"
                                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                />
                              </svg>
                              Submitting...
                            </span>
                          ) : (
                            <>
                              <Send className="size-4 mr-2" />
                              Submit
                            </>
                          )}
                        </Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>

              {/* Prayer cards */}
              {loadingPrayers ? (
                <div className="space-y-6">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="bg-white rounded-2xl p-6 border border-[#d6e3df] animate-pulse"
                    >
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 shrink-0 rounded-full bg-[#e4eeeb]" />
                        <div>
                          <div className="h-4 w-24 bg-[#e4eeeb] rounded" />
                          <div className="h-3 w-16 bg-[#e4eeeb] rounded mt-1" />
                        </div>
                      </div>
                      <div className="h-4 w-full bg-[#e4eeeb] rounded mb-2" />
                      <div className="h-4 w-3/4 bg-[#e4eeeb] rounded" />
                    </div>
                  ))}
                </div>
              ) : failedPrayers ? (
                <p role="alert" className="rounded-2xl bg-white p-6 text-[#455e60]">
                  We couldn’t load the public prayers right now. Try refreshing the page in a moment.
                </p>
              ) : prayers.length === 0 ? (
                <div className="rounded-3xl border border-[#d6e3df] bg-white px-3 py-12 text-center md:py-16">
                  <Heart className="size-9 mx-auto text-[#13585b] mb-5" />
                  <h3
                    className="text-3xl font-normal tracking-tight font-display mb-3"
                  >
                    No prayer requests yet
                  </h3>
                  <p
                    className="mx-auto max-w-md font-body mb-8 text-[#455e60]"
                  >
                    Public prayer requests appear here only after the person asks to share and Pastor Mike approves them.
                  </p>
                  <Button
                    onClick={() => setPrayerDialogOpen(true)}
                    className="bg-[#13585b] hover:bg-[#0d4446] text-white h-12 px-5 rounded-full cursor-pointer"
                  >
                    Submit a Prayer Request
                  </Button>
                </div>
              ) : (
                <div className="space-y-6">
                  {prayers.map((prayer) => {
                    const hasPrayed = prayedIds.has(prayer.id);
                    return (
                      <Card
                        key={prayer.id}
                        className="bg-white ring-1 ring-[#d6e3df] rounded-2xl py-0"
                      >
                        <CardContent className="p-6">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-3">
                                <div className="w-10 h-10 shrink-0 rounded-full bg-[#e4eeeb] flex items-center justify-center">
                                  <span
                                    className="font-display text-sm font-medium text-[#13585b]"
                                  >
                                    {prayer.isAnonymous
                                      ? "?"
                                      : prayer.name.charAt(0)}
                                  </span>
                                </div>
                                <div>
                                  <p
                                    className="font-body font-bold text-[#102c34]"
                                  >
                                    {prayer.isAnonymous
                                      ? "Anonymous"
                                      : prayer.name}
                                  </p>
                                  <p
                                    className="text-xs font-body text-[#455e60]"
                                  >
                                    {formatTimeAgo(prayer.createdAt)}
                                  </p>
                                </div>
                              </div>
                              <p
                                className="font-body leading-relaxed text-[#455e60]"
                              >
                                {prayer.request}
                              </p>
                            </div>
                          </div>

                          <div className="mt-4 pt-4 border-t border-[#d6e3df] flex flex-wrap items-center justify-between gap-3">
                            <div className="relative">
                              <Button
                                onClick={() => handlePray(prayer.id)}
                                disabled={hasPrayed}
                                variant="outline"
                                className={`font-body h-11 font-semibold text-sm rounded-full cursor-pointer ${
                                  poppingPrayId === prayer.id ? "animate-pop-scale" : ""
                                } ${
                                  hasPrayed
                                    ? "bg-[#13585b]/10 text-[#13585b] border-transparent"
                                    : "border-[#13585b] text-[#13585b] hover:bg-[#13585b] hover:text-white"
                                }`}
                              >
                                <Heart
                                  className="size-4 mr-2"
                                  fill={hasPrayed ? "currentColor" : "none"}
                                />
                                {hasPrayed ? "Prayed" : "I'm Praying"}
                              </Button>
                              {floatingPrayId === prayer.id && (
                                <span
                                  className="absolute -top-2 left-1/2 -translate-x-1/2 text-sm font-bold animate-float-up-plus pointer-events-none text-[#13585b]"
                                >
                                  +1
                                </span>
                              )}
                            </div>
                            <span
                              className="text-sm font-body text-[#455e60]"
                            >
                              <span
                                className="font-bold text-[#13585b]"
                              >
                                {prayer.prayerCount}
                              </span>{" "}
                              {prayer.prayerCount === 1 ? "person" : "people"}{" "}
                              praying
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ─── TESTIMONIES TAB ─── */}
          {activeTab === "testimonies" && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-12">
                <h2
                  className="text-4xl font-normal tracking-tight md:text-5xl font-display"
                >
                  Testimony Wall
                </h2>

                <Dialog
                  open={testimonyDialogOpen}
                  onOpenChange={setTestimonyDialogOpen}
                >
                  <DialogTrigger
                    render={
                      <Button className="bg-[#13585b] hover:bg-[#0d4446] text-white h-12 px-6 rounded-full cursor-pointer" />
                    }
                  >
                    <Plus className="size-4 mr-2" />
                    Share Testimony
                  </DialogTrigger>
                  <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl bg-white p-5 text-[#102c34] accent-[#13585b] sm:max-w-lg sm:p-8">
                    <DialogHeader>
                      <DialogTitle
                        className="pr-5 text-3xl font-normal tracking-tight font-display"
                      >
                        Share Your Testimony
                      </DialogTitle>
                    </DialogHeader>

                    <form
                      onSubmit={handleTestimonySubmit}
                      className="space-y-5 mt-4"
                    >
                      <div>
                        <label
                          htmlFor="testimony-name"
                          className="block text-sm font-body font-semibold mb-2 text-[#455e60]"
                        >
                          Your Name (optional)
                        </label>
                        <Input
                          id="testimony-name"
                          type="text"
                          value={testimonyName}
                          onChange={(e) => setTestimonyName(e.target.value)}
                          disabled={testimonyAnonymous}
                          placeholder="Enter your name..."
                          className="h-12 border-[#b0c7c2] focus-visible:border-[#13585b] focus-visible:ring-[#13585b]/20 rounded-lg font-body text-[#102c34] px-4"
                        />
                      </div>

                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          id="testimony-anonymous"
                          checked={testimonyAnonymous}
                          onChange={(e) =>
                            setTestimonyAnonymous(e.target.checked)
                          }
                          className="w-5 h-5 shrink-0 rounded border-[#b0c7c2] text-[#13585b] focus:ring-[#13585b]"
                        />
                        <label
                          htmlFor="testimony-anonymous"
                          className="font-body text-sm text-[#455e60]"
                        >
                          Post anonymously
                        </label>
                      </div>

                      <div>
                        <label
                          htmlFor="testimony-text"
                          className="block text-sm font-body font-semibold mb-2 text-[#455e60]"
                        >
                          Your Testimony
                        </label>
                        <Textarea
                          id="testimony-text"
                          value={testimonyText}
                          onChange={(e) => setTestimonyText(e.target.value)}
                          placeholder="Share how God has worked in your life..."
                          rows={6}
                          className="border-[#b0c7c2] focus-visible:border-[#13585b] focus-visible:ring-[#13585b]/20 rounded-lg font-body text-[#102c34] px-4 py-3 resize-none"
                          required
                        />
                      </div>

                      {testimonyError && (
                        <p role="alert" className="text-red-700 text-sm text-center font-body font-medium">
                          {testimonyError}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-3">
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1 h-12 border-[#b0c7c2] text-[#455e60] hover:border-[#13585b] hover:text-[#13585b] font-body font-semibold text-sm rounded-full cursor-pointer"
                          onClick={() => setTestimonyDialogOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          disabled={
                            !testimonyText.trim() || testimonySubmitting
                          }
                          className="flex-1 h-12 bg-[#13585b] hover:bg-[#0d4446] text-white font-body font-semibold text-sm rounded-full cursor-pointer disabled:opacity-50"
                        >
                          {testimonySubmitting ? (
                            <span className="flex items-center gap-2">
                              <svg
                                className="animate-spin h-4 w-4"
                                fill="none"
                                viewBox="0 0 24 24"
                              >
                                <circle
                                  className="opacity-25"
                                  cx="12"
                                  cy="12"
                                  r="10"
                                  stroke="currentColor"
                                  strokeWidth="4"
                                />
                                <path
                                  className="opacity-75"
                                  fill="currentColor"
                                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                />
                              </svg>
                              Submitting...
                            </span>
                          ) : (
                            <>
                              <Send className="size-4 mr-2" />
                              Submit
                            </>
                          )}
                        </Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>

              {/* Testimony cards */}
              {loadingTestimonies ? (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="bg-white rounded-2xl p-8 border border-[#d6e3df] animate-pulse"
                    >
                      <div className="flex items-center gap-3 mb-5">
                        <div className="w-12 h-12 shrink-0 rounded-full bg-[#e4eeeb]" />
                        <div>
                          <div className="h-4 w-24 bg-[#e4eeeb] rounded" />
                          <div className="h-3 w-16 bg-[#e4eeeb] rounded mt-1" />
                        </div>
                      </div>
                      <div className="h-4 w-full bg-[#e4eeeb] rounded mb-2" />
                      <div className="h-4 w-3/4 bg-[#e4eeeb] rounded" />
                    </div>
                  ))}
                </div>
              ) : failedTestimonies ? (
                <p role="alert" className="rounded-2xl bg-white p-6 text-[#455e60]">
                  We couldn’t load the public testimonies right now. Try refreshing the page in a moment.
                </p>
              ) : testimonies.length === 0 ? (
                <div className="rounded-3xl border border-[#d6e3df] bg-white px-3 py-12 text-center md:py-16">
                  <BookOpen className="size-9 mx-auto text-[#13585b] mb-5" />
                  <h3
                    className="text-3xl font-normal tracking-tight font-display mb-3"
                  >
                    No testimonies yet
                  </h3>
                  <p className="mx-auto max-w-md font-body mb-8 text-[#455e60]">
                    Be the first to share how God has moved in your life.
                  </p>
                  <Button
                    onClick={() => setTestimonyDialogOpen(true)}
                    className="bg-[#13585b] hover:bg-[#0d4446] text-white h-12 px-5 rounded-full cursor-pointer"
                  >
                    Share Your Testimony
                  </Button>
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {testimonies.map((testimony) => {
                    const hasBlessed = blessedIds.has(testimony.id);
                    return (
                      <Card
                        key={testimony.id}
                        className="bg-white ring-1 ring-[#d6e3df] rounded-2xl py-0 flex flex-col"
                      >
                        <CardContent className="p-8 flex flex-col flex-1">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-5">
                              <div className="w-12 h-12 shrink-0 rounded-full bg-[#e4eeeb] flex items-center justify-center">
                                <span
                                  className="font-display text-lg font-medium text-[#13585b]"
                                >
                                  {testimony.isAnonymous
                                    ? "?"
                                    : testimony.name.charAt(0)}
                                </span>
                              </div>
                              <div>
                                <p
                                  className="font-body font-bold text-[#102c34]"
                                >
                                  {testimony.isAnonymous
                                    ? "Anonymous"
                                    : testimony.name}
                                </p>
                                <p
                                  className="text-xs font-body text-[#455e60]"
                                >
                                  {formatTimeAgo(testimony.createdAt)}
                                </p>
                              </div>
                            </div>
                            <p
                              className="font-body leading-relaxed text-[#455e60]"
                            >
                              {testimony.text}
                            </p>
                          </div>

                          {!testimony.approved && (
                            <div className="mt-4">
                              <Badge className="bg-amber-100 text-amber-800 border-amber-200 font-body text-xs font-semibold">
                                Pending Review
                              </Badge>
                            </div>
                          )}

                          <div className="mt-6 pt-5 border-t border-[#d6e3df] flex flex-wrap items-center justify-between gap-3">
                            <div className="relative">
                              <Button
                                onClick={() => handleBlessed(testimony.id)}
                                disabled={hasBlessed}
                                variant="outline"
                                className={`font-body h-11 font-semibold text-sm rounded-full cursor-pointer ${
                                  poppingBlessedId === testimony.id ? "animate-pop-scale" : ""
                                } ${
                                  hasBlessed
                                    ? "bg-[#13585b]/10 text-[#13585b] border-transparent"
                                    : "border-[#d6e3df] text-[#455e60] hover:bg-[#13585b] hover:text-white hover:border-[#13585b]"
                                }`}
                              >
                                <Heart
                                  className="size-4 mr-2"
                                  fill={hasBlessed ? "currentColor" : "none"}
                                />
                                {hasBlessed ? "Blessed" : "This Blessed Me"}
                              </Button>
                              {floatingBlessedId === testimony.id && (
                                <span
                                  className="absolute -top-2 left-1/2 -translate-x-1/2 text-sm font-bold animate-float-up-plus pointer-events-none text-[#13585b]"
                                >
                                  +1
                                </span>
                              )}
                            </div>
                            <span
                              className="text-sm font-body text-[#455e60]"
                            >
                              <span
                                className="font-bold text-[#13585b]"
                              >
                                {testimony.blessedCount}
                              </span>{" "}
                              blessed
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="bg-[#e4eeeb] px-6 py-16 text-center md:py-24">
        <BookOpen className="mx-auto mb-6 size-7 text-[#13585b]" strokeWidth={1.5} />
        <blockquote className="mx-auto mb-6 max-w-3xl font-display text-3xl leading-tight tracking-tight lg:text-4xl">
          {activeTab === "prayers"
            ? "“Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God.”"
            : "“So then faith comes by hearing, and hearing by the word of God.”"}
        </blockquote>
        <cite className="font-semibold text-[#13585b] not-italic">
          {activeTab === "prayers" ? "Philippians 4:6" : "Romans 10:17 (NKJV)"}
        </cite>
      </section>

      {/* ── Prayer Celebration Overlay ── */}
      {showPrayerCelebration && (
        <div role="status" className="fixed inset-0 overflow-hidden pointer-events-none z-50 flex items-center justify-center">
          {/* Celebration message */}
          <div
            className="bg-white rounded-2xl shadow-2xl px-8 py-6 text-center animate-celebration-card-in"
          >
            <p className="text-3xl mb-2">🙏</p>
            <p className="font-display text-2xl font-medium text-[#102c34]">
              Prayer Received
            </p>
            <p className="font-body text-sm mt-1 text-[#455e60]">
              We&apos;re lifting you up in prayer
            </p>
          </div>
          {/* Floating hearts */}
          {heartPositions.map((left, i) => (
            <div
              key={i}
              className="absolute text-2xl md:text-3xl"
              style={{
                left: `${left}%`,
                bottom: "40%",
                animation: `float-up-heart 2.5s ease-out ${heartDelays[i]}s forwards`,
                opacity: 0,
              }}
            >
              <Heart aria-hidden className="size-6 fill-current text-[#13585b]" />
            </div>
          ))}
        </div>
      )}

      {/* ── Testimony Celebration Overlay ── */}
      {showTestimonyCelebration && (
        <div role="status" className="fixed inset-0 overflow-hidden pointer-events-none z-50 flex items-center justify-center">
          {/* Celebration message */}
          <div
            className="bg-white rounded-2xl shadow-2xl px-8 py-6 text-center animate-celebration-card-in relative z-10"
          >
            <p className="text-3xl mb-2">✨</p>
            <p className="font-display text-2xl font-medium text-[#102c34]">
              Thank You For Sharing
            </p>
            <p className="font-body text-sm mt-1 text-[#455e60]">
              Your testimony will move and inspire others
            </p>
          </div>
          {/* Burst particles */}
          {burstParticles.map((particle, i) => (
            <div
              key={i}
              className="absolute rounded-full"
              style={{
                width: `${particle.size}px`,
                height: `${particle.size}px`,
                backgroundColor: particle.color,
                left: "50%",
                top: "50%",
                ["--tx" as string]: `${particle.tx}px`,
                ["--ty" as string]: `${particle.ty}px`,
                ["--tx2" as string]: `${particle.tx2}px`,
                ["--ty2" as string]: `${particle.ty2}px`,
                animation: `burst-out 1.8s ease-out ${i * 0.05}s forwards`,
                opacity: 0,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
