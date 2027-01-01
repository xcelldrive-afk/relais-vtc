import type { RidePlatform } from "@relais/shared";

export type PlatformFilter = "all" | "platforms" | RidePlatform | "invalid";

export function parsePlatformFilter(_value: unknown): PlatformFilter {
  return "all";
}
