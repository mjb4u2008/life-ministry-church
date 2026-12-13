"use client";

import { useState, useRef } from "react";
import { BookOpen, LoaderCircle, RotateCcw } from "lucide-react";

interface ScriptureResponse {
  scripture: {
    text: string;
    reference: string;
  };
  story: string;
  exploreMore: {
    reference: string;
    description: string;
  }[];
}

export default function AskPage() {
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [response, setResponse] = useState<ScriptureResponse | null>(null);
  const [userQuestion, setUserQuestion] = useState("");
  const [showSharePrompt, setShowSharePrompt] = useState(false);
  const [shareStatus, setShareStatus] = useState<"idle" | "sharing" | "success" | "error">("idle");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const question = input.trim();
    setUserQuestion(question);
    setError("");
    setIsLoading(true);
    setShowSharePrompt(false);
    setShareStatus("idle");

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question }),
      });

      if (res.ok) {
        const data: ScriptureResponse = await res.json();
        setInput("");
        setResponse(data);
      } else {
        setError(
          "Unable to seek Scripture right now. Please try again, or visit our Prayer Wall where our community can support you."
        );
      }
    } catch {
      setError(
        "Unable to connect right now. Please try again in a moment."
      );
    }

    setIsLoading(false);
  };

  const topic = userQuestion.substring(0, 100);
  const handleShare = async () => {
    if (!response || shareStatus === "sharing") return;
    setShareStatus("sharing");

    try {
      const res = await fetch("/api/ask/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          scripture: response.scripture.reference,
        }),
      });
      setShareStatus(res.ok ? "success" : "error");
    } catch {
      setShareStatus("error");
    }
  };

  const handleAskAgain = () => {
    setResponse(null);
    setUserQuestion("");
    setError("");
    setShowSharePrompt(false);
    setShareStatus("idle");
    // Focus the textarea after state updates
    setTimeout(() => textareaRef.current?.focus(), 100);
  };

  return (
    <div className="tide-page">
      <header className="tide-intro">
        <h1>Ask The Word</h1>
        <p>Bring a question or tell us what’s on your heart. Find a passage of Scripture to read and reflect on today.</p>
      </header>

      <div className="mx-auto w-[88%] max-w-2xl py-12 [overflow-wrap:anywhere] md:py-20">
        {isLoading ? (
          <p className="flex items-center justify-center gap-3 text-lg text-[#13585b]" role="status">
            <LoaderCircle className="size-6 animate-spin" /> Seeking Scripture for you…
          </p>
        ) : !response ? (
          <form onSubmit={handleSubmit}>
            <label htmlFor="reflection" className="block font-display text-3xl leading-tight tracking-tight sm:text-4xl">
              What’s weighing on you today?
            </label>
            <textarea
              id="reflection"
              aria-describedby="reflection-note"
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Share what's on your heart..."
              rows={5}
              className="mt-5 block w-full resize-y rounded-2xl border border-[#b0c7c2] bg-white p-5 text-lg leading-relaxed placeholder:text-[#526c6d] focus:border-[#13585b]"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
            />
            <div className="mt-5 flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
              <p id="reflection-note" className="max-w-sm text-sm leading-relaxed text-[#455e60]">
                AI uses your words to suggest a reading. Leave out names and personal details.
              </p>
              <button type="submit" disabled={!input.trim()} className="tide-button shrink-0 disabled:cursor-not-allowed disabled:opacity-50">
                <BookOpen className="size-5" /> Seek Scripture
              </button>
            </div>
            {error && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-red-800">{error}</p>}
          </form>
        ) : (
          <article>
            <figure className="border-b border-[#d6e3df] pb-9 text-center">
              <BookOpen className="mx-auto mb-6 size-7 text-[#13585b]" strokeWidth={1.5} />
              <blockquote className="font-display text-3xl leading-tight tracking-tight sm:text-4xl">
                {response.scripture.text}
              </blockquote>
              <figcaption className="mt-5 font-semibold text-[#13585b]">{response.scripture.reference}</figcaption>
            </figure>
            <p className="my-9 text-lg leading-relaxed">{response.story}</p>
            <section>
              <h2 className="font-display text-3xl font-normal tracking-tight">Further reading</h2>
              <dl className="mt-4 divide-y divide-[#d6e3df]">
                {response.exploreMore.map((item, index) => (
                  <div key={index} className="grid gap-2 py-4 sm:grid-cols-[1fr_2fr]">
                    <dt className="font-semibold text-[#13585b]">{item.reference}</dt>
                    <dd className="text-[#455e60]">{item.description}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
              <button onClick={handleAskAgain} disabled={shareStatus === "sharing"} className="tide-button">
                <RotateCcw className="size-4" /> Ask Again
              </button>
              {shareStatus === "success" ? (
                <p role="status" className="text-[#13585b]">Thank you for sharing</p>
              ) : !showSharePrompt && (
                <button
                  onClick={() => setShowSharePrompt(true)}
                  className="min-h-11 font-medium text-[#13585b] underline underline-offset-4"
                >
                  Share this topic with Pastor Mike
                </button>
              )}
            </div>
            {showSharePrompt && shareStatus !== "success" && (
              <section className="mt-8 rounded-2xl bg-[#e4eeeb] p-6">
                <h2 className="font-display text-2xl font-normal">Share this with Pastor Mike?</h2>
                <p className="mt-2 text-sm text-[#455e60]">
                  Pastor Mike will see this excerpt from your question and the Scripture reference. Check for personal details before sharing.
                </p>
                <p className="my-5 whitespace-pre-wrap">{topic}</p>
                <p className="mb-5 font-semibold">{response.scripture.reference}</p>
                {shareStatus === "error" && <p role="alert" className="mb-4 text-red-800">We couldn’t share your topic. Try again in a moment.</p>}
                <div className="flex flex-wrap gap-3">
                  <button className="tide-button" onClick={handleShare} disabled={shareStatus === "sharing"}>
                    {shareStatus === "sharing" ? "Sharing…" : "Share with Pastor Mike"}
                  </button>
                  <button
                    className="min-h-11 px-3 text-[#13585b] hover:underline"
                    disabled={shareStatus === "sharing"}
                    onClick={() => { setShowSharePrompt(false); setShareStatus("idle"); }}
                  >
                    No thanks
                  </button>
                </div>
              </section>
            )}
          </article>
        )}
      </div>
    </div>
  );
}
