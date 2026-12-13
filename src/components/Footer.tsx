"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MinistryMark } from "./MinistryMark";
import { usePublicEvents } from "./PublicEvents";

export function Footer({ year }: { year: number }) {
  const { events } = usePublicEvents();
  if (usePathname().startsWith("/admin")) return null;
  return (
    <footer className="bg-[#102c34] py-14 text-white">
      <div className="tide-wrap">
        <div className="grid grid-cols-2 gap-7 sm:grid-cols-[2fr_1fr_1fr]">
          <div className="col-span-2 sm:col-span-1">
            <Link href="/"><MinistryMark /></Link>
            <p className="mt-4 text-white/75">Lord Is Forever Emmanuel</p>
          </div>
          <nav aria-label="Gather" className="grid gap-4">
            <Link href="/watch">Join or watch</Link>
            <Link href="/welcome">I’m new</Link>
            <Link href="/#pastor">Meet Pastor Mike</Link>
            {events.length > 0 && <Link href="/events">Events</Link>}
          </nav>
          <nav aria-label="Connect" className="grid gap-4">
            <Link href="/community">Prayer &amp; care</Link>
            <Link href="/testimonies">Testimonies</Link>
            <Link href="/ask">Ask the Word</Link>
            <Link href="/give">Give</Link>
          </nav>
        </div>
        <div className="mt-12 flex flex-wrap justify-between gap-3 border-t border-white/20 pt-6 text-sm text-white/70">
          <span>© {year} L.I.F.E. Ministry</span>
          <Link href="/admin">Ministry admin</Link>
        </div>
      </div>
    </footer>
  );
}
