"use client";

import { useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, Heart, LockKeyhole, PenLine, Users } from "lucide-react";
import { CommunityReader } from "./CommunityReader";
import styles from "./community.module.css";

type Step = "write" | "review" | "received" | "read";
type Tab = "prayers" | "testimonies";

export default function CommunityPage() {
  const params = useSearchParams();
  const tab = params.get("tab") === "testimonies" ? "testimonies" : "prayers";

  function selectTab(next: Tab) {
    const url = new URL(window.location.href);
    if (next === "prayers") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  }

  return (
    <section className={styles.scene} data-tab={tab} aria-labelledby="care-heading">
      <div className={styles.column}>
        <div className={styles.ornament} aria-hidden>
          {tab === "prayers" ? <Heart /> : <BookOpen />}
        </div>
        <h1 id="care-heading">Prayer &amp; <em>Care</em></h1>
        <div className={styles.tabs} role="group" aria-label="Prayer and testimony">
          <button aria-pressed={tab === "prayers"} onClick={() => selectTab("prayers")}>Prayer requests</button>
          <button aria-pressed={tab === "testimonies"} onClick={() => selectTab("testimonies")}>Testimonies</button>
        </div>
        {/* Separate in-memory drafts keep a private prayer out of the public testimony form. */}
        <CarePanel prayer active={tab === "prayers"} />
        <CarePanel prayer={false} active={tab === "testimonies"} />
      </div>
    </section>
  );
}

function CarePanel({ prayer, active }: { prayer: boolean; active: boolean }) {
  const [step, setStep] = useState<Step>("write");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [share, setShare] = useState(false);
  const [contact, setContact] = useState(false);
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const kind = prayer ? "prayer" : "testimony";
  const limit = prayer ? 4000 : 2000;

  function show(next: Step) {
    setError("");
    setStep(next);
    panel.current?.focus({ preventScroll: true });
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !message.trim()) return;
    const author = { name: name.trim() || "Anonymous", isAnonymous: !name.trim() };
    const body = prayer ? {
      ...author, request: message.trim(), sharePublic: share, contactPermission: contact,
      ...(contact && { email: email.trim(), preferredContact: "email" }),
      website: new FormData(event.currentTarget).get("website"),
    } : { ...author, text: message.trim() };
    setSaving(true);
    setError("");
    try {
      const response = await fetch(prayer ? "/api/prayers" : "/api/testimonies", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "We couldn’t send this. Please try again.");
        return;
      }
      setMessage("");
      setName("");
      setEmail("");
      setContact(false);
      show("received");
    } catch {
      setError("We couldn’t confirm delivery. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  function writeAgain() {
    if (step === "received") setShare(false);
    show("write");
  }

  return (
    <div hidden={!active} data-step={active ? step : undefined}>
      <div className={styles.paper} tabIndex={-1} ref={panel}>
        {step === "write" && (
          <>
            <label className={styles.prompt} htmlFor={kind}>
              {prayer ? "How can we pray for you?" : "What has God done in your life?"}
            </label>
            <textarea
              id={kind} value={message} onChange={e => setMessage(e.target.value)}
              maxLength={limit} aria-describedby={kind + "-audience"}
              placeholder={prayer ? "Tell Pastor Mike what’s on your heart…" : "Share a moment when you felt God at work…"}
            />
            {message.length > limit - 200 && <p className={styles.counter} role="status">{limit - message.length} characters left</p>}
            <div className={styles.actions}>
              <span id={kind + "-audience"} className={styles.audience}>
                {prayer && !share ? <><LockKeyhole /> Pastor only</> : <><Users /> Public after approval</>}
              </span>
              <button className="tide-button" disabled={!message.trim()} onClick={() => show("review")}>
                Continue <ArrowRight />
              </button>
            </div>
          </>
        )}
        {step === "review" && (
          <form onSubmit={send} className={styles.review}>
            <fieldset disabled={saving}>
              {prayer ? (
                <>
                  <legend className={styles.prompt}>Who can see your request?</legend>
                  <div className={styles.choices}>
                    <label><input type="radio" name="visibility" checked={!share} onChange={() => setShare(false)} /> Pastor only</label>
                    <label><input type="radio" name="visibility" checked={share} onChange={() => setShare(true)} /> Share publicly after approval</label>
                  </div>
                  <input hidden aria-hidden name="website" autoComplete="off" tabIndex={-1} />
                </>
              ) : (
                <legend className={styles.prompt}>Share your testimony</legend>
              )}
              <p className={styles.note}>
                {prayer && !share
                  ? "Your request goes to Pastor Mike’s private inbox."
                  : "Pastor Mike reviews public posts. Leave your name blank to post anonymously."}
              </p>
              <label className={styles.field}>Your name (optional)
                <input type="text" placeholder="Anonymous" maxLength={prayer ? 120 : 100} autoComplete="off" value={name} onChange={e => setName(e.target.value)} />
              </label>
              {prayer && (
                <>
                  <label className={styles.permission}>
                    <input type="checkbox" checked={contact} onChange={e => setContact(e.target.checked)} />
                    Pastor Mike may email me
                  </label>
                  {contact && <label className={styles.field}>Email (kept private)
                    <input type="email" autoComplete="email" value={email} required onChange={e => setEmail(e.target.value)} />
                  </label>}
                  <p className={styles.notice}>In an emergency, call local emergency services. This inbox isn’t monitored for urgent needs.</p>
                </>
              )}
            </fieldset>
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <div className={styles.actions}>
              <button type="button" className={styles.back} disabled={saving} onClick={() => show("write")}><ArrowLeft /> Back</button>
              <button className="tide-button" disabled={saving}>{saving ? "Sending…" : prayer ? "Send prayer request" : "Send testimony"}</button>
            </div>
          </form>
        )}
        {step === "received" && (
          <div className={styles.thanks} role="status">
            <h2 className={styles.prompt}>{prayer ? "Prayer received" : "Testimony received"}</h2>
            <p>{prayer && !share ? "Your request is with Pastor Mike and will stay private." : "Pastor Mike will review your " + (prayer ? "request" : "testimony") + " before it appears here."}</p>
            <blockquote>{prayer
              ? "“Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God.”"
              : "“So then faith comes by hearing, and hearing by the word of God.”"}</blockquote>
            <cite>{prayer ? "Philippians 4:6" : "Romans 10:17 (NKJV)"}</cite>
          </div>
        )}
        {step === "read" && <CommunityReader prayer={prayer} saving={saving} setSaving={setSaving} />}
      </div>
      {step === "write" && (
        <button className={styles.link} onClick={() => show("read")}>
          {prayer ? "Pray for others" : "Read testimonies"} <ArrowRight />
        </button>
      )}
      {(step === "read" || step === "received") && (
        <button className={styles.link} disabled={saving} onClick={writeAgain}>
          <PenLine /> {prayer ? "Write a prayer request" : "Write a testimony"}
        </button>
      )}
    </div>
  );
}
