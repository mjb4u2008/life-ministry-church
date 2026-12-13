"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AudioLines, Heart, Menu, Music2, X } from "lucide-react";
import { MinistryMark } from "./MinistryMark";
import { usePublicEvents } from "./PublicEvents";

const mainLinks = [
  ["/", "Home"], ["/welcome", "I’m New"], ["/watch", "Watch"],
  ["/ask", "Ask the Word"], ["/community", "Prayer & Care"],
];

export function Header() {
  const path = usePathname();
  const { events } = usePublicEvents();
  const links = events.length ? [...mainLinks, ["/events", "Events"]] : mainLinks;
  const menu = [...links, ["/give", "Give"], ["/testimonies", "Testimonies"]];
  const admin = path.startsWith("/admin");
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 20);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    const pause = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("[data-pause-music]")) {
        audio.current?.pause();
      }
    };
    document.addEventListener("click", pause);
    return () => document.removeEventListener("click", pause);
  }, []);

  async function toggleAudio() {
    if (!audio.current) return;
    if (playing) audio.current.pause();
    else {
      audio.current.volume = 0.48;
      await audio.current.play().catch(() => setPlaying(false));
    }
  }

  return (
    <header className="site-head" data-solid={admin || open || scrolled}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) { close(); trigger.current?.focus(); }
      }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}
    >
      <audio ref={audio} src="/audio/shore.mp3" loop preload="none"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <div className="tide-wrap head-row">
        <Link href={admin ? "/admin" : "/"} onClick={close}><MinistryMark /></Link>
        {admin ? <Link className="text-sm font-semibold" href="/">View website ↗</Link> : <>
          <nav aria-label="Main navigation" className="hidden lg:flex">
            {links.map(([href, label]) => (
              <Link key={href} aria-current={path === href ? "page" : undefined} href={href}>{label}</Link>
            ))}
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <button type="button" className="circle-control music-toggle inline-flex" onClick={toggleAudio}
              aria-label={playing ? "Pause ambient music" : "Play ambient music"} aria-pressed={playing}>
              {playing ? <AudioLines size={20} /> : <Music2 size={19} />}
            </button>
            <Link className="head-action hidden lg:inline-flex" href="/give"><Heart size={18} />Give</Link>
            <Link className="head-action inline-flex lg:hidden" data-compact={!open && !scrolled && (path === "/" || path === "/watch")} href="/watch" onClick={close}>Join</Link>
            <button type="button" ref={trigger} className="circle-control inline-flex lg:hidden"
              aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}
              aria-controls="mobile-navigation" onClick={() => setOpen(!open)}>
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </>}
      </div>
      {open && !admin && (
        <nav id="mobile-navigation" className="tide-wrap lg:hidden" aria-label="Mobile navigation">
          {menu.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} onClick={close}>{label}</Link>)}
        </nav>
      )}
    </header>
  );
}
