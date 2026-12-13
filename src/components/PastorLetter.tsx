"use client";

import { useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check, LockKeyhole, Mail, Play, X } from "lucide-react";
import styles from "./PastorLetter.module.css";

// The ministry published this message on both channels. Use the full YouTube
// recording in the player, and send visitors to the ministry's own profile.
const recording = "wbU68LOwOIo";
const tiktok = "https://www.tiktok.com/@l.i.f.e.ministry";

function PrivateNote({ close, busy, setBusy }: {
  close: () => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const [reply, setReply] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const message = String(form.get("message") ?? "").trim();
    if (!message) {
      setError("Write a message before sending.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/care", {
        method: "POST",
        signal: AbortSignal.timeout(15000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "note", message, website: form.get("website"),
          ...(reply && { contactPermission: true, email: form.get("email") }),
        }),
      });
      const result = await response.json();
      if (response.ok && result.submitted) {
        setSent(true);
      } else {
        setError(response.status === 429 ? "Please wait a few minutes before sending another note." :
          response.status === 400 ? result.error : "Your note couldn’t be sent. Please try again.");
      }
    } catch {
      setError("We couldn’t confirm delivery. Your note may already be in the inbox.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) return (
    <div className={styles.thanks} role="status">
      <Check size={36} />
      <h2 id="pastor-dialog-title">Your note was sent.</h2>
      <p>It’s in the ministry’s private care inbox.</p>
      <button className="tide-button" onClick={close}>Done</button>
    </div>
  );
  return (
    <form onSubmit={submit} className={styles.note}>
      <h2 id="pastor-dialog-title"><label htmlFor="pastor-note">Dear Pastor Mike,</label></h2>
      <p><LockKeyhole size={15} /> This goes to the ministry’s private inbox.</p>
      <textarea id="pastor-note" name="message" required maxLength={4000} placeholder="Write your note here…" disabled={busy} />
      <input type="text" name="website" autoComplete="off" tabIndex={-1} hidden />
      <label className={styles.reply}>
        <input type="checkbox" checked={reply} onChange={e => setReply(e.currentTarget.checked)} disabled={busy} />
        I’d like a reply by email
      </label>
      {reply && <label className={styles.email}>Your email
        <input name="email" type="email" maxLength={254} autoComplete="email" required disabled={busy} />
      </label>}
      {error && <div className={styles.error} role="alert">{error}</div>}
      <button type="submit" className="tide-button" disabled={busy}>{busy ? "Sending…" : "Send private note"}</button>
    </form>
  );
}

export function PastorLetter() {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<"note" | "video" | null>(null);

  function open(content: "note" | "video", button: HTMLButtonElement) {
    setPanel(content);
    if (!dialog.current?.open) {
      trigger.current = button;
      dialog.current?.showModal();
    } else {
      dialog.current.scrollTop = 0;
      dialog.current.querySelector("button")?.focus();
    }
  }

  return (
    <section className={styles.coast} aria-labelledby="film-title" id="welcome">
      <div className={styles.letter} id="pastor">
        <p className={styles.byline}>A few minutes with Pastor Mike</p>
        <h2 id="film-title">The Perfect <em>Love Letter</em></h2>
        <button type="button" className={styles.preview} data-pause-music
          aria-label="Watch the message, The Perfect Love Letter, 4 minutes and 6 seconds"
          aria-haspopup="dialog" onClick={e => open("video", e.currentTarget)}>
          <Image src="/images/perfect-love-letter-poster.jpg" alt="" fill sizes="(max-width: 1024px) 90vw, 920px" />
          <span className={styles.play}><Play size={22} fill="currentColor" /><span>Watch the message</span></span>
          <time dateTime="PT4M6S">4:06</time>
        </button>
        <div className={styles.actions}>
          <button type="button" onClick={e => open("note", e.currentTarget)}><Mail size={18} /> Write a private note</button>
          <a href={tiktok} target="_blank" rel="noopener noreferrer" data-pause-music>TikTok <ArrowUpRight size={16} /></a>
          <Link href="/welcome">I’m new here <ArrowUpRight size={16} /></Link>
        </div>
      </div>
      <dialog ref={dialog} className={styles.popup} aria-labelledby="pastor-dialog-title" data-panel={panel}
        onCancel={e => { if (busy) e.preventDefault(); }}
        onClose={() => {
          setPanel(null);
          trigger.current?.focus({ preventScroll: true });
        }}
        onClick={e => { if (!busy && e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className={styles.sheet}>
          <button className={styles.close} disabled={busy} onClick={() => dialog.current?.close()} aria-label="Close" type="button"><X size={22} /></button>
          {panel === "video" && <>
            <h2 id="pastor-dialog-title">The Perfect Love Letter</h2>
            <iframe title="The Perfect Love Letter with Pastor Mike"
              src={`https://www.youtube-nocookie.com/embed/${recording}?autoplay=1&playsinline=1&rel=0`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
            <div className={styles.videoLinks}>
              <button onClick={e => open("note", e.currentTarget)}><Mail size={17} /> Write a private note</button>
              <a href={`https://youtu.be/${recording}`} target="_blank" rel="noopener" onClick={() => dialog.current?.close()}>Open on YouTube <ArrowUpRight size={16} /></a>
            </div>
          </>}
          {panel === "note" && <PrivateNote busy={busy} setBusy={setBusy} close={() => dialog.current?.close()} />}
        </div>
      </dialog>
    </section>
  );
}
