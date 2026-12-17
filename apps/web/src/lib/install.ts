"use client";
/**
 * Installing Causewayside as an app (WIN-07, D-118).
 *
 * Chrome, Edge and Samsung Internet fire `beforeinstallprompt` once the site meets their install rules
 * (a manifest and a service worker). A small script in the page keeps that event (layout.tsx) so the
 * app can offer "Install" where it fits, rather than the browser's own bar at a random moment
 * (web.dev, "Patterns for promoting PWA installation"). Safari has no such event: on an iPhone or iPad
 * the way in is Share, then Add to Home Screen, so we show those steps instead. Firefox on Android has
 * its own menu item and no event; we say nothing there rather than guess.
 */
import { useEffect, useState } from "react";
import { isNative } from "./native";

interface PromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __cwInstall?: PromptEvent | null;
  }
}

/** How this browser installs: its own prompt, Safari's Share sheet, already installed, or no way we know. */
export type InstallWay = "prompt" | "ios" | "installed" | "none";


/** An iPhone or iPad. iPadOS asks for the desktop site, so it says "Macintosh": a touch screen gives it away. */
export function isIos(ua: string, touchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}

/** Pure: which way applies, from what the browser says. */
export function installWay(o: { standalone: boolean; prompt: boolean; ua: string; touchPoints: number }): InstallWay {
  if (o.standalone) return "installed";
  if (o.prompt) return "prompt";
  if (isIos(o.ua, o.touchPoints)) return "ios";
  return "none";
}

function current(): InstallWay {
  if (typeof window === "undefined") return "none";
  // The iOS app (WIN-12) is already installed, and Add to Home Screen would only add the website.
  if (isNative()) return "installed";
  const nav = navigator as Navigator & { standalone?: boolean };
  return installWay({
    standalone: window.matchMedia?.("(display-mode: standalone)").matches || nav.standalone === true,
    prompt: !!window.__cwInstall,
    ua: navigator.userAgent,
    touchPoints: navigator.maxTouchPoints ?? 0,
  });
}

/** The install way for this browser, kept up to date, and a function that shows the browser's prompt. */
export function useInstall(): { way: InstallWay; install: () => Promise<boolean> } {
  const [way, setWay] = useState<InstallWay>("none");
  useEffect(() => {
    const update = () => setWay(current());
    update();
    window.addEventListener("cw-installable", update);
    return () => window.removeEventListener("cw-installable", update);
  }, []);
  const install = async () => {
    const e = window.__cwInstall;
    if (!e) return false;
    // The event can be used once. Chrome fires a fresh one if the person says no.
    window.__cwInstall = null;
    await e.prompt();
    const { outcome } = await e.userChoice;
    setWay(current());
    return outcome === "accepted";
  };
  return { way, install };
}
