import { CameraOff, HeartHandshake, MonitorPlay, MicOff } from "lucide-react";
import Link from "next/link";
import { WelcomeForm } from "@/components/care";

const firstVisit = [
  { icon: MonitorPlay, title: "Join online", text: "Open the Google Meet link in Chrome on your phone or computer." },
  { icon: MicOff, title: "Listen at your own pace", text: "Keep your microphone muted until you feel like speaking." },
  { icon: CameraOff, title: "Camera optional", text: "You can keep your camera off for the whole gathering." },
  { icon: HeartHandshake, title: "Bring your questions", text: "Whether you’re exploring faith or have been in church for years, there’s a place for you here." },
];

export default function WelcomePage() {
  return (
    <div className="tide-page">
      <header className="tide-intro">
        <h1>Come exactly as you are.</h1>
        <p>Join us from home on Sunday mornings or Wednesday evenings. We meet online through Google Meet.</p>
        <Link className="tide-button mt-7" href="/watch">
          See the next gathering
        </Link>
      </header>
      <div className="tide-wrap grid items-start gap-12 py-14 lg:grid-cols-[.8fr_1.2fr] lg:gap-20 lg:py-24">
        <section className="lg:pt-8">
          <h2 className="font-display text-4xl font-normal tracking-tight md:text-5xl">Your first visit</h2>
          <ul className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-1">
            {firstVisit.map(({ icon: Icon, title, text }) => (
              <li className="flex items-start gap-4" key={title}>
                <Icon className="mt-0.5 size-6 shrink-0 text-[#13585b]" strokeWidth={1.5} />
                <div>
                  <h3 className="font-body text-lg font-semibold">{title}</h3>
                  <p className="mt-1.5 max-w-sm text-[#455e60]">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-3xl border border-[#d6e3df] bg-white p-5 sm:p-9 lg:p-10">
          <h2 className="font-display text-3xl font-normal tracking-tight sm:text-4xl">Let us welcome you personally</h2>
          <p className="mt-3 mb-7 text-[#455e60]">If you’d like a personal welcome or help joining, send Pastor Mike a private note.</p>
          <WelcomeForm compact />
        </section>
      </div>
    </div>
  );
}
