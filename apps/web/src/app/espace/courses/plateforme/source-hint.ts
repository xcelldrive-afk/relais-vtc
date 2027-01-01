import type { RidePlatform } from "@relais/shared";
export type PlatformHint={kind:"none"}|{kind:"ambiguous"}|{kind:"suggested";platform:RidePlatform};
export function detectPlatformHint(_text:unknown):PlatformHint{return {kind:"none"};}
