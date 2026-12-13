"use client";

import { useState, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import styles from "./DailyScripture.module.css";

interface DailyScriptureData {
  verse: string;
  reference: string;
  reflection: string;
}

const FALLBACK: DailyScriptureData = {
  verse: "For I know the plans I have for you, declares the Lord, plans for welfare and not for evil, to give you a future and a hope.",
  reference: "Jeremiah 29:11",
  reflection: "God's love for you is beyond measure — it changes everything.",
};

export function DailyScriptureSection() {
  const [scripture, setScripture] = useState<DailyScriptureData>(FALLBACK);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchScripture() {
      try {
        const res = await fetch("/api/daily-scripture");
        if (res.ok) {
          const data = await res.json();
          if (data.verse && data.reference) {
            setScripture(data);
          }
        }
      } catch (error) {
        console.error("Failed to fetch daily scripture:", error);
      }
      setLoading(false);
    }
    fetchScripture();
  }, []);

  return (
    <section aria-labelledby="daily-title" className={styles.reading} aria-busy={loading}>
      <div className={styles.layout}>
        <h2 id="daily-title">A word for today</h2>
        <blockquote>“{scripture.verse}”</blockquote>
        <p className={styles.reference}>{scripture.reference}</p>
        {scripture.reflection && (
          <details>
            <summary>Read the reflection <ChevronDown size={16} aria-hidden="true" /></summary>
            <p>{scripture.reflection}</p>
          </details>
        )}
      </div>
    </section>
  );
}
