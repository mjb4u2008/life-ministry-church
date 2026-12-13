"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, ChevronDown, LoaderCircle, RotateCcw } from "lucide-react";
import { contextFor, QUESTION_LIMIT, type Reading, type Turn } from "@/lib/ask/conversation";
import { ShareTopic } from "./ShareTopic";
import styles from "./ask.module.css";

const examples = [
  ["Worry", "How can I find peace when I’m worried about the future?"],
  ["Forgiveness", "How do I forgive someone who hurt me?"],
  ["Grief", "I miss someone I love. Where can I find comfort?"],
  ["Direction", "How do I know which path to take?"],
];
const prompts = [
  ["Go deeper", "Could you explain the context of this passage?"],
  ["Help me pray", "Can you help me pray about this?"],
];

function Book() {
  return <div className={styles.book} aria-hidden="true"><BookOpen size={29} strokeWidth={1.45} /></div>;
}

function Support() {
  return <aside className={styles.support}>
    If you’re in immediate danger, contact local emergency services. In the U.S., call or text <a href="tel:988">988</a> for crisis support or <a href="https://988lifeline.org/" target="_blank" rel="noreferrer">chat with a counselor</a>.
  </aside>;
}

function ReflectionText({ turn }: { turn: Turn }) {
  return <>
    {turn.crisis && <Support />}
    <p className={styles.story}>{turn.story}</p>
    {turn.step && <div className={styles.step}><h2>One step for today</h2><p>{turn.step}</p></div>}
  </>;
}

export function Reflection() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const latest = useRef<HTMLElement>(null);
  const [opening] = turns;
  const current = turns.at(-1);

  useEffect(() => {
    if (turns.length === 1) window.scrollTo({ top: 0, behavior: "instant" });
    if (turns.length) latest.current?.focus({ preventScroll: true });
    if (turns.length > 1) latest.current?.scrollIntoView({ block: "start" });
  }, [turns]);

  function startOver() {
    if (!window.confirm("Clear this conversation and start a new question?")) return;
    setInput("");
    setError("");
    setTurns([]);
    window.scrollTo({ top: 0, behavior: "instant" });
    requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }

  async function ask() {
    const question = input.trim();
    if (busy || !question) return;
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question, history: contextFor(turns) }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!result.ok) {
        setError(result.status === 429 ? "Please wait a minute before asking again." :
          "We couldn’t prepare a reflection. Your question is still here. Please try again.");
        return;
      }
      const reply: Reading = await result.json();
      setTurns(previous => [...previous, { ...reply, question }]);
      setInput("");
    } catch {
      setError("The connection was interrupted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const composer = (
    <form className={styles.composer} onSubmit={event => { event.preventDefault(); void ask(); }}>
      <div className={styles.paper}>
        <label htmlFor="question">{opening ? "Continue the conversation" : "What’s on your heart?"}</label>
        <textarea ref={field} id="question" value={input} rows={opening ? 2 : 3}
          aria-describedby="ai-note" maxLength={QUESTION_LIMIT}
          placeholder={opening ? "Ask a follow-up in your own words…" : "Write a question or tell us what you’re going through…"}
          readOnly={busy} onChange={event => setInput(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void ask();
            }
          }} />
        <div className={styles.row}>
          <span className={styles.counter}>{input.length.toLocaleString("en-US")} / 1,500</span>
          <button className="tide-button" disabled={!input.trim() || busy}>
            {busy ? <><LoaderCircle className="animate-spin" size={18} /> {opening ? "Reflecting…" : "Finding a passage…"}</>
              : <>{opening ? "Ask a follow-up" : "Find a verse"} <ArrowRight size={18} /></>}
          </button>
        </div>
      </div>
      <div role="status" className="sr-only">{busy && "Preparing a reflection"}</div>
      {error && <div className={styles.error} role="alert">{error}
        <details><summary>Need immediate help?</summary><Support /></details>
      </div>}
      <div className={styles.prompts}>
        {!opening && <span>Start with</span>}
        {(opening ? prompts : examples).map(([label, sample]) => (
          <button type="button" key={label} disabled={busy} onClick={() => {
            if (input.trim() && ![...examples, ...prompts].some(([, q]) => q === input) &&
              !window.confirm("Replace what you’ve written with this question?")) return;
            setInput(sample);
            field.current?.focus();
          }}>{label}</button>
        ))}
      </div>
      <p id="ai-note" className={styles.notice}>
        {opening ? "AI uses your first question and recent replies for context. Refreshing clears this conversation." :
          "AI helps you reflect on Scripture. Leave out identifying details. You choose what to share with Pastor Mike."}
      </p>
    </form>
  );

  if (!opening) return (
    <div className={styles.intro}>
      <div className={styles.column}>
        <Book />
        <h1>Ask the <em>Word</em></h1>
        <p className={styles.lead}>Find a Bible passage that speaks to your situation and a step you can take today.</p>
        {composer}
      </div>
    </div>
  );

  return (
    <div className={styles.reading}>
      <header className={styles.passage}>
        <h1>Ask the Word</h1>
        <figure ref={turns.length === 1 ? latest : null} tabIndex={-1}>
          <blockquote>“{opening.scripture.text}”</blockquote>
          <figcaption>{opening.scripture.reference} · {opening.translation}</figcaption>
        </figure>
      </header>
      <div className={styles.column}>
        <div className={styles.row}>
          <ShareTopic turn={opening} />
          <button className={styles.link} disabled={busy} onClick={startOver}><RotateCcw size={16}/> Start over</button>
        </div>
        <details className={styles.question}>
          <summary>Your question <ChevronDown size={16} /></summary><p>{opening.question}</p>
        </details>
        <ReflectionText turn={opening} />
        {opening.exploreMore.length > 0 && <details className={styles.more}>
          <summary><BookOpen size={18} /> Further reading <ChevronDown size={16} /></summary>
          {opening.exploreMore.map((passage, i) => <figure key={i}>
            <blockquote>{passage.text}</blockquote>
            <figcaption>{passage.reference} · {opening.translation}</figcaption>
          </figure>)}
        </details>}
        {turns.slice(1).map((turn, index) => (
          <article key={index} className={styles.followUp} tabIndex={-1}
            ref={turn === current ? latest : null}>
            <h2>{turn.question}</h2>
            {turn.scripture.reference !== turns[index].scripture.reference && (
              <figure>
                <blockquote>“{turn.scripture.text}”</blockquote>
                <figcaption>{turn.scripture.reference} · {turn.translation}</figcaption>
              </figure>
            )}
            <ReflectionText turn={turn} />
            <div className={styles.row}>
              <ShareTopic turn={turn} />
              {turn === current && <button className={styles.link} disabled={busy} onClick={startOver}>
                <RotateCcw size={16} /> Start over
              </button>}
            </div>
          </article>
        ))}
        {composer}
        <p className={styles.notice}>Bible text from the <a href="https://berean.bible/" target="_blank" rel="noreferrer">Berean Standard Bible</a>. AI reflections can make mistakes.</p>
      </div>
    </div>
  );
}
