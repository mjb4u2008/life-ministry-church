import { HeartHandshake, Sprout, Users } from "lucide-react";
import { GivingPanel } from "@/components/giving";

const givingPurposes = [
  { icon: Users, title: "Weekly ministry", text: "Sunday worship, Wednesday gatherings and Bible study resources." },
  { icon: HeartHandshake, title: "Pastoral care", text: "Prayer, personal follow-up, and practical help for people in need." },
  { icon: Sprout, title: "Outreach", text: "Opportunities to encourage and serve the wider community." },
];

export default function GivePage() {
  return (
    <div className="tide-page">
      <header className="tide-intro">
        <h1>Support the ministry</h1>
        <p>Your gift helps us worship together and care for our neighbors. Giving is always optional.</p>
      </header>
      <div className="tide-wrap grid items-start gap-12 py-9 lg:grid-cols-[1.2fr_1fr] lg:gap-20 lg:py-20">
        <section className="min-w-0">
          <GivingPanel />
        </section>
        <section className="lg:sticky lg:top-28">
          <h2 className="font-display text-4xl font-normal tracking-tight md:text-5xl">Where your gift goes</h2>
          <ul className="mt-7 divide-y divide-[#d6e3df]">
            {givingPurposes.map(({ icon: Icon, title, text }) => (
              <li className="flex gap-4 py-6" key={title}>
                <Icon className="size-6 shrink-0 text-[#13585b]" strokeWidth={1.5} />
                <div>
                  <h3 className="font-body text-lg font-semibold">{title}</h3>
                  <p className="mt-1.5 max-w-sm text-[#455e60]">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
