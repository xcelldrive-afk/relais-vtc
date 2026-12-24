"use client";

import { useEffect, useState } from "react";
import { nextTheme, parseTheme, THEME_KEY, type ThemeChoice } from "@/lib/theme";

const LABELS: Record<ThemeChoice, string> = { auto: "Auto", jour: "Jour", nuit: "Nuit" };
const PATHS: Record<ThemeChoice, string> = {
  auto: "M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18",
  jour: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5",
  nuit: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z",
};

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [choice, setChoice] = useState<ThemeChoice>("auto");
  useEffect(() => {
    try { setChoice(parseTheme(localStorage.getItem(THEME_KEY))); } catch { /* stockage refusé : thème du téléphone */ }
  }, []);
  const change = () => {
    const next = nextTheme(choice);
    setChoice(next);
    try { localStorage.setItem(THEME_KEY, next); } catch { /* le choix ne sera pas gardé */ }
    window.dispatchEvent(new Event("relais-theme"));
  };
  return (
    <button type="button" onClick={change} aria-label={`Affichage : ${LABELS[choice]}. Changer`}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-semibold hover:bg-sunken ${className}`}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={PATHS[choice]} /></svg>
      {LABELS[choice]}
    </button>
  );
}
