"use client";

import { usePathname } from "next/navigation";
import { isFullScreen } from "@/lib/full-screen";

export function HiddenOnFullScreen({ children }: { children: React.ReactNode }) {
  return isFullScreen(usePathname()) ? null : children;
}
