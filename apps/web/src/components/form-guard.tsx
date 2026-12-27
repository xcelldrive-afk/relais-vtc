"use client";

import { useEffect } from "react";
import { keepRefusedInput } from "@/lib/form-guard";

/** Posé une fois dans la mise en page : après un refus, aucun formulaire ne perd ce qui a été saisi. */
export function FormGuard() {
  useEffect(() => {
    document.addEventListener("reset", keepRefusedInput, true);
    return () => document.removeEventListener("reset", keepRefusedInput, true);
  }, []);
  return null;
}
