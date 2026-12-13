"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PastorLetter } from "@/components/PastorLetter";
import { ArrowUpRight } from "lucide-react";
import { DailyScriptureSection } from "@/components/DailyScripture";
import { GatheringExperience } from "@/components/gatherings";
import { ReminderSection } from "@/components/ReminderSignup";
import { usePublicEvents } from "@/components/PublicEvents";

interface CommunityPreview {
  id: string;
  name: string;
  text: string;
  count: number;
}

export default function HomePage() {
  const { events } = usePublicEvents();
  const [activeTab, setActiveTab] = useState<"prayers" | "testimonies">("prayers");
  const [previewPrayers, setPreviewPrayers] = useState<CommunityPreview[]>([]);
  const [previewTestimonies, setPreviewTestimonies] = useState<CommunityPreview[]>([]);

  useEffect(() => {
    fetch("/api/prayers")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.prayers?.length) {
          setPreviewPrayers(
            data.prayers.slice(0, 3).map(
              (prayer: {
                id: string;
                name: string;
                request: string;
                prayerCount: number;
              }) => ({
                id: prayer.id,
                name: prayer.name,
                text: prayer.request,
                count: prayer.prayerCount,
              }),
            ),
          );
        }
      })
      .catch(() => {});

    fetch("/api/testimonies")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.testimonies?.length) {
          setPreviewTestimonies(
            data.testimonies.slice(0, 3).map(
              (testimony: {
                id: string;
                name: string;
                text: string;
                blessedCount: number;
              }) => ({
                id: testimony.id,
                name: testimony.name,
                text: testimony.text,
                count: testimony.blessedCount,
              }),
            ),
          );
        }
      })
      .catch(() => {});
  }, []);

  const communityItems =
    activeTab === "prayers" ? previewPrayers : previewTestimonies;

  return (
    <div className="tide-page">
      <GatheringExperience mode="home" />

      <PastorLetter />

      <DailyScriptureSection />

      <section className="tide-wrap py-16 sm:py-24" aria-labelledby="community-heading">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <h2 className="tide-heading" id="community-heading">Our church family</h2>
          <div className="flex rounded-full bg-[#e4eeeb] p-1" role="group" aria-label="Community stories">
            {(["prayers","testimonies"] as const).map((tab) => (
              <button key={tab} aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)}
                className="min-h-12 rounded-full px-3 text-sm font-semibold aria-pressed:bg-[#13585b] aria-pressed:text-white sm:px-5">
                {tab === "prayers" ? "Prayer requests" : "Testimonies"}
              </button>
            ))}
          </div>
        </div>
        <div className="my-8 grid gap-8 border-y border-[#d6e3df] py-9 md:grid-cols-3">
          {communityItems.length ? communityItems.map((item) => (
            <article key={item.id} className="flex flex-col gap-5">
              <p className="line-clamp-5 text-lg leading-relaxed">{item.text}</p>
              <p className="mt-auto text-sm text-[#455e60]">
                <strong>{item.name}</strong> · {item.count} {activeTab === "prayers" ? "praying" : "blessed"}
              </p>
            </article>
          )) : <p className="md:col-span-3">
            {activeTab === "prayers" ? "No public prayer requests have been shared yet." : "No testimonies have been published yet."}
          </p>}
        </div>
        <Link className="tide-button" href={activeTab === "prayers" ? "/community" : "/testimonies"}>
          {activeTab === "prayers" ? "Ask for prayer" : "Share your testimony"} <ArrowUpRight size={19} />
        </Link>
      </section>

      <section id="heart" className="heart-scene">
        <div className="tide-wrap">
          <p className="mb-5 text-lg">What L.I.F.E. means</p>
          <h2 className="tide-heading max-w-2xl">Lord Is Forever Emmanuel</h2>
          <p className="mt-6 max-w-md text-lg">Emmanuel means “God with us.” We gather from different places and carry each other in prayer throughout the week.</p>
          <div className="mt-8 flex flex-wrap gap-6 font-semibold">
            <Link href="/watch">Watch messages ↗</Link>
            {events.length > 0 && <Link href="/events">See events ↗</Link>}
            <Link href="/ask">Ask the Word ↗</Link>
          </div>
        </div>
      </section>
      <ReminderSection />
    </div>
  );
}
