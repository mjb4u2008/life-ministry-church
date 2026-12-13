"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function ShoreScene({ evening, ready }: { evening: boolean; ready: boolean }) {
  const scene = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [motion, setMotion] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const day = evening ? "wednesday" : "sunday";

  useEffect(() => {
    if (!scene.current || !window.IntersectionObserver) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const update = () => setMotion(!reduced.matches && !connection?.saveData);
    update();
    reduced.addEventListener("change", update);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(scene.current);
    return () => {
      reduced.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const player = video.current;
    if (!player || !ready || !visible || !motion || unsupported) return;
    const src = '/video/' + day + '.mp4';
    if (player.getAttribute("src") !== src) player.src = src;
    let active = true;
    const play = () => {
      if (document.hidden) player.pause();
      else void player.play().catch(error => {
        if (!active || error.name === "AbortError") return;
        if (error.name === "NotSupportedError") setUnsupported(true);
        setMotion(false);
      });
    };
    play();
    document.addEventListener("visibilitychange", play);
    return () => {
      active = false;
      player.pause();
      document.removeEventListener("visibilitychange", play);
    };
  }, [day, ready, visible, motion, unsupported]);

  const label = motion ? "Pause waves" : "Play waves";
  return <>
    <div ref={scene} className="shore-scene" aria-hidden="true">
      <video ref={video} key={day} muted playsInline loop preload="none" disablePictureInPicture
        onPlaying={event => event.currentTarget.classList.add("playing")}
        onError={() => setUnsupported(true)} />
    </div>
    {ready && !unsupported && (
      <button className="motion-toggle circle-control" type="button" title={label} aria-label={label}
        onClick={() => setMotion(current => !current)}>
        {motion ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
      </button>
    )}
  </>;
}
