"use client";

import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";

/** Même URL et même jeton que la page ; pas de GPS ni de rafraîchissement en arrière-plan. */
export function RefreshTracking() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    function refreshVisible() {
      if (document.visibilityState === "visible" && !pending && navigator.onLine) {
        startTransition(() => router.refresh());
      }
    }
    const timer = window.setInterval(refreshVisible, 30_000);
    document.addEventListener("visibilitychange", refreshVisible);
    window.addEventListener("online", refreshVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshVisible);
      window.removeEventListener("online", refreshVisible);
    };
  }, [router, pending]);

  return (
    <button type="button" disabled={pending} onClick={() => startTransition(() => router.refresh())}
      className="min-h-11 shrink-0 rounded-lg px-2 text-sm font-semibold text-brand underline disabled:opacity-70">
      {pending ? "Actualisation…" : "Actualiser"}
    </button>
  );
}
