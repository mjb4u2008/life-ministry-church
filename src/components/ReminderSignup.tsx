"use client";

import { useState } from "react";

export function ReminderSignup() {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [contactType, setContactType] = useState<"email" | "phone">("email");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [consent, setConsent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim()) return;

    setIsSubmitting(true);
    setStatus("idle");
    setErrorMessage("");

    try {
      const res = await fetch("/api/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          contactType,
          contact: contact.trim(),
          consent,
          signupContext: "reminder-form",
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setStatus("success");
        setName("");
        setContact("");
        setConsent(false);
      } else {
        setStatus("error");
        setErrorMessage(data.error || "Something went wrong");
      }
    } catch {
      setStatus("error");
      setErrorMessage("Connection error. Please try again.");
    }

    setIsSubmitting(false);
  };

  if (status === "success") {
    return (
      <div className="animate-fade-in rounded-3xl bg-white p-7 text-center text-[var(--text)] sm:p-9" role="status">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center bg-[var(--primary)]">
          <svg
            className="w-8 h-8 text-white"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
        </div>
        <h3 className="mb-2 text-2xl font-extrabold">
          You&apos;re all set.
        </h3>
        <p className="text-[var(--text)]/70">
          You’re signed up for ministry reminders.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-white p-6 text-[var(--text)] sm:p-8">
      <form onSubmit={handleSubmit} className="space-y-5">
        <label className="block text-sm font-bold" htmlFor="reminder-name">
          Name
          <input
            id="reminder-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            className="mt-2 min-h-12 w-full rounded-xl border border-[#c0d0cc] bg-white px-4 py-3 text-base outline-none transition-colors focus:border-[var(--primary)]"
            required
          />
        </label>

        {/* Contact Type Toggle */}
        <div className="flex rounded-xl border border-[#c0d0cc] bg-[var(--mist)] p-1" aria-label="Reminder type" role="group">
          <button
            type="button"
            onClick={() => setContactType("email")}
            aria-pressed={contactType === "email"}
            className={`rounded-lg min-h-11 flex-1 px-3 py-2 text-sm font-bold transition-colors ${
              contactType === "email"
                ? "bg-[var(--text)] text-white"
                : "text-[var(--text)]/65 hover:text-[var(--text)]"
            }`}
          >
            Email
          </button>
          <button
            type="button"
            onClick={() => setContactType("phone")}
            aria-pressed={contactType === "phone"}
            className={`rounded-lg min-h-11 flex-1 px-3 py-2 text-sm font-bold transition-colors ${
              contactType === "phone"
                ? "bg-[var(--text)] text-white"
                : "text-[var(--text)]/65 hover:text-[var(--text)]"
            }`}
          >
            Text Me
          </button>
        </div>

        <label className="block text-sm font-bold" htmlFor="reminder-contact">
          {contactType === "email" ? "Email" : "Phone number"}
          <input
            id="reminder-contact"
            type={contactType === "email" ? "email" : "tel"}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            autoComplete={contactType === "email" ? "email" : "tel"}
            className="mt-2 min-h-12 w-full rounded-xl border border-[#c0d0cc] bg-white px-4 py-3 text-base outline-none transition-colors focus:border-[var(--primary)]"
            required
          />
        </label>

        {status === "error" && (
          <p aria-live="polite" className="border-2 border-red-700 bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>
        )}

        <label className="flex items-start gap-3 text-sm leading-relaxed text-[var(--text)]/72">
          <input
            checked={consent}
            className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
            onChange={(event) => setConsent(event.target.checked)}
            required
            type="checkbox"
          />
          <span>
            I agree to receive {contactType === "email" ? "email" : "text"} reminders from L.I.F.E. Ministry. I can opt out anytime.
          </span>
        </label>

        <button
          type="submit"
          disabled={isSubmitting || !name.trim() || !contact.trim() || !consent}
          className="rounded-full min-h-13 w-full bg-[var(--primary)] px-6 py-3 font-extrabold text-white transition-colors hover:bg-[var(--text)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? "Signing up..." : "Sign me up"}
        </button>
      </form>
    </div>
  );
}

export function ReminderSection() {
  return (
    <section className="bg-[#e4eeeb] py-16 sm:py-24" id="reminded">
      <div className="tide-wrap grid items-center gap-10 md:grid-cols-2 lg:gap-24">
        <div>
          <h2 className="tide-heading">Stay in touch with L.I.F.E.</h2>
          <p className="mt-5 max-w-md text-lg text-[#455e60]">
            Receive occasional ministry reminders by email or text. For a specific service, choose “Add to calendar” in the schedule.
          </p>
        </div>
        <ReminderSignup />
      </div>
    </section>
  );
}
