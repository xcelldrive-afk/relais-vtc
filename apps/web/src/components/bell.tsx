import Link from "next/link";
import { connection } from "next/server";
import { isAdmin } from "@/lib/admin";
import { requireDriverId } from "@/lib/auth";
import { unreadCount } from "@/lib/notifications";
import { NotificationsLink } from "./notifications-link";

/** Cloche des notifications (mise à jour en direct), et lien « Administration » pour les admins si demandé. */
export async function Bell({ adminLink = false, wrap = false }: { adminLink?: boolean; wrap?: boolean }) {
  await connection();
  let count = 0;
  let admin = false;
  try {
    const driverId = await requireDriverId();
    [count, admin] = await Promise.all([unreadCount(driverId), adminLink ? isAdmin(driverId) : Promise.resolve(false)]);
  } catch {
    return null; // pas connecté ou fiche à compléter : les pages s'en chargent
  }
  return (
    <div className={`flex items-center gap-1 ${wrap ? "min-w-0" : ""}`}>
      {admin && (
        <Link href="/admin" className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-muted hover:bg-sunken hover:text-ink">
          Administration
        </Link>
      )}
      <NotificationsLink initialCount={count} />
    </div>
  );
}
