import { isRidePlatform, type RidePlatform } from "@relais/shared";

export type PlatformFilter = "all" | "platforms" | RidePlatform | "invalid";

/** A malformed selection must never silently broaden the search. */
export function parsePlatformFilter(value: unknown): PlatformFilter {
  if (value === undefined || value === "all") return "all";
  if (value === "platforms" || isRidePlatform(value)) return value;
  return "invalid";
}
