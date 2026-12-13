"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  BookOpenText,
  CalendarDays,
  Check,
  Copy,
  ArrowUpRight,
  ChevronRight,
  PencilLine,
  HeartHandshake,
  HandCoins,
  ImageIcon,
  LoaderCircle,
  MessageSquareText,
  PlaySquare,
} from "lucide-react";
import type { GatheringOccurrence, GatheringSeries, GatheringStoreV1 } from "@/lib/gatherings";
import { sessionTime, weeklySessions } from "./weekly";
import styles from "./Weekly.module.css";

const groups = [
  { title: "Teaching", links: [
    { href: "/admin/legacy?tab=past-lessons", label: "Messages & media", icon: PlaySquare },
    { href: "/admin/legacy?tab=daily-scripture", label: "Daily Scripture", icon: BookOpen },
    { href: "/admin/legacy?tab=flyer", label: "Flyer generator", icon: ImageIcon },
  ] },
  { title: "People", links: [
    { href: "/admin/legacy?tab=insights", label: "Ask the Word topics", icon: BookOpenText },
    { href: "/admin/care", label: "Pastoral care inbox", icon: HeartHandshake },
    { href: "/admin/legacy?tab=messaging", label: "Messaging", icon: MessageSquareText },
  ] },
  { title: "Ministry", links: [
    { href: "/admin/events", label: "Events center", icon: CalendarDays },
    { href: "/admin/giving", label: "Online giving", icon: HandCoins },
  ] },
];

function Invitation({ series, slot }: { series: GatheringSeries; slot: GatheringOccurrence }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState("");
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 3000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    const url = new URL("/watch", window.location.origin);
    url.searchParams.set("session", series.kind);
    url.searchParams.set("date", slot.localDate);
    const invitation = [
      `Join us online for ${series.name} at L.I.F.E. Ministry!`,
      sessionTime(slot.startsAt),
      slot.title !== series.name && slot.title,
      slot.scripture,
      url.href,
    ].filter(Boolean).join("\n");
    try {
      await navigator.clipboard.writeText(invitation);
      setManual("");
      setCopied(true);
    } catch {
      setManual(invitation);
    }
  }

  return <>
    <button type="button" onClick={copy} className={styles.textLink} aria-live="polite">
      {copied ? <Check size={16} /> : <Copy size={16} />}
      {copied ? "Invitation copied" : "Copy invitation"}
    </button>
    {manual && <label className={styles.manual}>Select and copy this invitation
      <textarea readOnly rows={6} value={manual} onFocus={event => event.target.select()} />
    </label>}
  </>;
}

export function AdminDashboard({ token, logout }: { token: string; logout: () => void }) {
  const [store, setStore] = useState<GatheringStoreV1 | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/gatherings?admin=1", {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401 || response.status === 403) {
        logout();
        return;
      }
      if (!response.ok) throw new Error("Unable to load gatherings");
      setStore(await response.json());
    } catch {
      setError("Gatherings could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [logout, token]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    const clock = window.setInterval(() => setNow(new Date()), 30_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(clock);
    };
  }, [load]);

  const sessions = store ? weeklySessions(store, now) : [];

  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <div className={styles.bar}>
          <h1>This Week</h1>
          <button className={styles.secondary} onClick={logout}>Sign out</button>
        </div>
        <p className={styles.note}>Prepare a message or copy an invitation to share with the congregation.</p>

        {loading ? (
          <LoaderCircle className="mx-auto my-16 size-8 animate-spin" aria-label="Loading gatherings" />
        ) : error ? (
          <div className={styles.error} role="alert">
            {error} <button className={styles.secondary} onClick={() => void load()}>Try again</button>
          </div>
        ) : (
          <div className={styles.sessions}>
            {sessions.map(({ series, slot, saved, visible, live }, index) => (
              <article className={styles.card} key={series.id}>
                <div className={styles.scene} data-kind={series.kind}>
                  <span>{live ? "Live now" : !visible ? "Not on website yet" : index === 0 ? "Up next" : "Scheduled"}</span>
                  <h2>{series.name}</h2>
                  {slot && <time dateTime={slot.startsAt}>{sessionTime(slot.startsAt)}</time>}
                </div>
                <div className={styles.body}>
                  <p className={styles.label}>
                    {!visible ? "Needs details" : saved ? "Topic published" : "Weekly schedule"}
                  </p>
                  <h3>{saved?.title || (visible ? "Add this week’s topic" : "Set up this gathering")}</h3>
                  {saved?.scripture && <p className={styles.note}>{saved.scripture}</p>}
                  <div className={styles.actions}>
                    <Link href={`/admin/gatherings/${series.id}`} className={styles.primary}>
                      <PencilLine size={17} />
                      {saved ? "Edit topic" : visible ? "Add topic" : "Set up gathering"}
                    </Link>
                    {visible && slot && (
                      <>
                        <Link className={styles.textLink} href={`/watch?session=${series.kind}`}>
                          View site <ArrowUpRight size={16} />
                        </Link>
                        <Invitation key={slot.id} series={series} slot={slot} />
                      </>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className={styles.tools}>
          {groups.map(group => (
            <section key={group.title}>
              <h2>{group.title}</h2>
              {group.links.map(tool => (
                <Link key={tool.href} href={tool.href}>
                  <tool.icon size={21} strokeWidth={1.65} />
                  {tool.label}
                  <ChevronRight className="ml-auto" size={17} />
                </Link>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
