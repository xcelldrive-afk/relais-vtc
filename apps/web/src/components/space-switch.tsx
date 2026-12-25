"use client";

import { useSyncExternalStore } from "react";
import { btn } from "@/components/ui";
import { nativeSpacesReady, toNative } from "@/lib/native-app";

const never = () => () => {};

/** Dans l'appli mobile seulement : revenir au choix « réserver » ou « je suis chauffeur ». */
export function SpaceSwitch({ label }: { label: string }) {
  const shown = useSyncExternalStore(never, nativeSpacesReady, () => false);
  if (!shown) return null;
  return <button type="button" onClick={() => toNative({ type: "space-choose" })} className={btn.quiet + " justify-self-start"}>{label}</button>;
}
