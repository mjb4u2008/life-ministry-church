import { useEffect, useId, useRef, useState } from "react";
import { Check, Mail, X } from "lucide-react";
import { QUESTION_LIMIT, type Turn } from "@/lib/ask/conversation";
import styles from "./ask.module.css";

export function ShareTopic({ turn }: { turn: Turn }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [topic, setTopic] = useState(turn.question);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const sending = status === "sending";

  useEffect(() => {
    if (status === "sent") dialog.current?.close();
  }, [status]);

  async function send() {
    if (sending || !topic.trim()) return;
    setStatus("sending");
    try {
      const result = await fetch("/api/ask/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim(), scripture: turn.scripture.reference }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!result.ok || !(await result.json()).success) throw new Error();
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }

  return <>
    {status === "sent" ? (
      <span className={styles.sent} role="status"><Check size={17} /> Shared with Pastor Mike</span>
    ) : (
      <button type="button" className={styles.link} aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}>
        <Mail size={17} /> Share with Pastor Mike
      </button>
    )}
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={heading}
      onCancel={event => { if (sending) event.preventDefault(); }}>
      <button className={styles.close} type="button" aria-label="Close" disabled={sending}
        onClick={() => dialog.current?.close()}><X size={21} /></button>
      <h2 id={heading}>Share with Pastor Mike</h2>
      <p>Help shape a future message. Only the topic below and its Scripture reference go to the ministry’s private admin page. Leave out names and personal details.</p>
      <label>Your topic
        <textarea value={topic} onChange={event => setTopic(event.target.value)}
          rows={4} maxLength={QUESTION_LIMIT} disabled={sending} />
      </label>
      <strong>{turn.scripture.reference}</strong>
      {status === "error" && <p className={styles.error} role="alert">We couldn’t confirm delivery. Your wording is still here.</p>}
      <div className={styles.row}>
        <button type="button" className={styles.link} disabled={sending} onClick={() => dialog.current?.close()}>Cancel</button>
        <button type="button" className="tide-button" disabled={sending || !topic.trim()} onClick={send}>
          {sending ? "Sending…" : "Send topic"}
        </button>
      </div>
    </dialog>
  </>;
}
