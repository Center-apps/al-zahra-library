"use client";
// Back and Forward (and the phone's back gesture) return you to the exact spot you left on a page.
//
// Why this is needed: page changes play a short animation (the ViewTransition in layout.tsx), so
// when you go Back the browser restores the scroll position while the PREVIOUS page is still on
// screen. If that page is shorter, the position is cut off at its bottom and you land too high.
//
// What it does: it remembers each page's scroll position as you go (in this browser tab only),
// and when you go Back or Forward it waits until the page you return to is in place and tall
// enough, then scrolls to the saved spot. It keeps that spot for a moment while the page settles
// (late images, the animation), and stops at once if you start scrolling yourself. Ordinary
// link clicks are left to Next.js, which opens the new page at the top.
// It draws nothing and changes nothing on the page.
import { useEffect } from "react";

const PREFIX = "scroll:";
const SETTLE_MS = 1200; // how long to keep the restored spot while the page settles

const pageKey = () => PREFIX + location.pathname + location.search;

export default function ScrollMemory() {
  useEffect(() => {
    if (!("scrollRestoration" in history)) return;
    history.scrollRestoration = "manual";

    let restoring = false;
    let frame = 0;

    const save = () => {
      if (restoring) return;
      try {
        sessionStorage.setItem(pageKey(), String(Math.round(window.scrollY)));
      } catch {
        // storage blocked (private mode etc.): Back simply opens the page at the top
      }
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        save();
      });
    };
    // Save the exact spot just before a link is followed (this runs before Next.js handles the click).
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.("a[href]")) save();
    };

    const restore = () => {
      let y = 0;
      try {
        y = Number(sessionStorage.getItem(pageKey())) || 0;
      } catch {
        return;
      }
      // y is 0 for a page you left at the top: it is still restored, so you don't keep the old page's spot
      restoring = true;
      const start = performance.now();
      const stop = () => {
        restoring = false;
        removeEventListener("wheel", stop);
        removeEventListener("touchstart", stop);
        removeEventListener("keydown", stop);
        removeEventListener("pointerdown", stop);
      };
      // you take over the moment you scroll, tap or press a key
      addEventListener("wheel", stop, { passive: true });
      addEventListener("touchstart", stop, { passive: true });
      addEventListener("keydown", stop);
      addEventListener("pointerdown", stop);
      const step = () => {
        if (!restoring) return;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        // "instant": the site uses smooth scrolling for in-page links; a restored spot should not glide
        if (max >= y - 1 && Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: "instant" });
        if (performance.now() - start < SETTLE_MS) requestAnimationFrame(step);
        else {
          if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: Math.min(y, Math.max(0, max)), behavior: "instant" });
          stop();
        }
      };
      requestAnimationFrame(step);
    };

    addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onClick, true);
    addEventListener("popstate", restore);
    addEventListener("pagehide", save);
    // A page opened fresh by Back/Forward or a reload (not from the in-site history) gets its spot too.
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (nav && (nav.type === "back_forward" || nav.type === "reload")) restore();

    return () => {
      removeEventListener("scroll", onScroll);
      document.removeEventListener("click", onClick, true);
      removeEventListener("popstate", restore);
      removeEventListener("pagehide", save);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
