import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { isAdmin } from "@/lib/admin";
import { requireDriverId } from "@/lib/auth";
import { unreadCount } from "@/lib/notifications";

async function Bell() {
  await connection();
  let count = 0;
  let admin = false;
  try {
    const driverId = await requireDriverId();
    [count, admin] = await Promise.all([unreadCount(driverId), isAdmin(driverId)]);
  } catch {
    return null; // pas connecté ou fiche à compléter : les pages s'en chargent
  }
  return (
    <div className="flex items-center gap-1">
      {admin && (
        <Link href="/admin/chauffeurs" className="flex min-h-11 items-center rounded-xl px-3 font-semibold hover:bg-sunken">
          Administration
        </Link>
      )}
      <Link href="/espace/notifications" className="flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold hover:bg-sunken" aria-label={`Notifications, ${count} non lue${count > 1 ? "s" : ""}`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        Notifications
        {count > 0 && <span className="rounded-full bg-accent px-2 text-sm font-bold text-ink">{count}</span>}
      </Link>
    </div>
  );
}

export default function SpaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between px-5 pt-2">
        <Link href="/espace" className="min-h-11 content-center font-semibold text-brand">
          Mon espace
        </Link>
        <Suspense fallback={null}>
          <Bell />
        </Suspense>
      </div>
      {children}
    </>
  );
}
