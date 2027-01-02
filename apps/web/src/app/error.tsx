"use client";

import { RecoveryPanel } from "@/components/recovery-panel";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <RecoveryPanel reset={reset} />;
}
