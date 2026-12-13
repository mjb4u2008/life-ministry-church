import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import type { PublicPrayer } from "@/lib/care";
import type { Testimony } from "@/lib/data";
import styles from "./community.module.css";

type Post = PublicPrayer | Testimony;

function reactions(key: string): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

interface ReaderProps {
  prayer: boolean;
  saving: boolean;
  setSaving: (value: boolean) => void;
}

export function CommunityReader({ prayer, saving, setSaving }: ReaderProps) {
  const endpoint = prayer ? "/api/prayers" : "/api/testimonies";
  const storageKey = prayer ? "prayedIds" : "blessedIds";
  const [posts, setPosts] = useState<Post[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [index, setIndex] = useState(0);
  const [supported, setSupported] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (state !== "loading") return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error();
        const data = await response.json();
        const items = prayer ? data.prayers : data.testimonies;
        if (!Array.isArray(items)) throw new Error();
        if (controller.signal.aborted) return;
        setPosts(items);
        setSupported(reactions(storageKey));
        setState("ready");
      } catch {
        if (!controller.signal.aborted) setState("error");
      }
    }
    load();
    return () => controller.abort();
  }, [endpoint, prayer, state, storageKey]);

  const post = posts[index];
  const done = post && supported.includes(post.id);

  async function support() {
    if (saving || done) return;
    setSaving(true);
    setFailed(false);
    try {
      const response = await fetch(endpoint, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: post.id, increment: true }),
      });
      if (!response.ok) throw new Error();
      const updated: Post = await response.json();
      setPosts(items => items.map(item => item.id === post.id ? updated : item));
      setSupported(ids => [...ids, post.id]);
      try {
        localStorage.setItem(storageKey, JSON.stringify([...reactions(storageKey), post.id]));
      } catch {
        // The reaction still succeeded when device storage is unavailable.
      }
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const topic = prayer ? "prayer requests" : "testimonies";
  if (state === "loading") return <p className={styles.empty} role="status">Loading {topic}…</p>;
  if (state === "error") return (
    <div className={styles.empty}>
      <p role="alert">We couldn’t load {topic}.</p>
      <button className={styles.back} onClick={() => setState("loading")}>Try again</button>
    </div>
  );
  if (!post) return (
    <div className={styles.empty} role="status">
      <h2 className={styles.prompt}>No public {topic} yet</h2>
      <p>When someone chooses to share, their {prayer ? "request" : "testimony"} will appear here after Pastor Mike approves it.</p>
    </div>
  );

  const count = "request" in post ? post.prayerCount : post.blessedCount;
  function move(by: number) {
    setFailed(false);
    setIndex(index + by);
  }

  return (
    <>
      <div aria-live="polite" aria-atomic>
        <div className={styles.byline}>
          <h2>{post.isAnonymous ? "Anonymous" : post.name}</h2>
          <time dateTime={post.createdAt}>{new Date(post.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</time>
        </div>
        <p className={styles.post} key={post.id} tabIndex={0}>{"request" in post ? post.request : post.text}</p>
      </div>
      {failed && <p role="alert" className={styles.error}>We couldn’t save your response. Please try again.</p>}
      <div className={styles.actions}>
        <button className={styles.back} disabled={done || saving} onClick={support}>
          <Heart fill={done ? "currentColor" : "none"} />
          {prayer ? (done ? "Prayed" : "I’m praying") : (done ? "Blessed" : "This blessed me")}
          <span aria-live="polite">{count}</span>
        </button>
        {posts.length > 1 && (
          <div className={styles.paging}>
            <button aria-label="Previous" disabled={!index || saving} onClick={() => move(-1)}><ChevronLeft /></button>
            <span>{index + 1} / {posts.length}</span>
            <button aria-label="Next" disabled={index === posts.length - 1 || saving} onClick={() => move(1)}><ChevronRight /></button>
          </div>
        )}
      </div>
    </>
  );
}
