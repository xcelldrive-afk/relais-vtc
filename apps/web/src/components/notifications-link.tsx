"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { nextLiveState } from "@/lib/live-count";

const EVERY_MS = 20_000;

/**
 * Lien « Notifications » avec le nombre de non lues, mis à jour sans recharger :
 * toutes les 20 s quand la page est visible, et dès qu'on revient sur l'onglet.
 * À l'arrivée d'une notification, la page se met à jour (statut d'une course, offres…).
 */
export function NotificationsLink({ initialCount }: { initialCount: number }) {
  const router = useRouter();
  const [count, setCount] = useState(initialCount);
  const last = useRef(initialCount);

  useEffect(() => {
    last.current = initialCount;
    setCount(initialCount);
  }, [initialCount]);

  useEffect(() => {
    let stopped = false;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/notifications/non-lues", { cache: "no-store" });
        if (!res.ok || stopped) return;
        const { count: next } = (await res.json()) as { count: number };
        const state = nextLiveState(last.current, next);
        last.current = state.count;
        setCount(state.count);
        if (state.refresh) router.refresh();
      } catch {
        // réseau coupé : on réessaie au prochain passage
      }
    };
    const timer = window.setInterval(check, EVERY_MS);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [router]);

  return (
    <Link
      href="/espace/notifications"
      className="flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold hover:bg-sunken"
      aria-label={`Notifications, ${count} non lue${count > 1 ? "s" : ""}`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      Notifications
      {count > 0 && <span className="rounded-full bg-accent px-2 text-sm font-bold text-ink">{count}</span>}
      <span aria-live="polite" className="sr-only">
        {count > 0 ? `${count} notification${count > 1 ? "s" : ""} non lue${count > 1 ? "s" : ""}` : ""}
      </span>
    </Link>
  );
}
