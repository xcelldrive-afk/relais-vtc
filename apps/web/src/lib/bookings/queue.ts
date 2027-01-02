import type { BookingQueue, BookingView } from "./list";
import type { PlatformFilter } from "./platform-filter";

export function bookingQueueHref(view: BookingView, queue: BookingQueue = "tout", q = "", page = 1, platform: PlatformFilter = "all"): string {
  const params = new URLSearchParams({ vue: view });
  if (view === "a-traiter" && queue !== "tout") params.set("filtre", queue);
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  if (platform !== "all") params.set("plateforme", platform);
  return `/espace/courses?${params}`;
}

/** Indication visuelle, pas une règle d'acceptation ou d'annulation. */
export function requestTiming(at: Date, now: Date): "passée" | "proche" | "à venir" {
  const remaining = at.getTime() - now.getTime();
  return remaining <= 0 ? "passée" : remaining <= 2 * 60 * 60 * 1000 ? "proche" : "à venir";
}
