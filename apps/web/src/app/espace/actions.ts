"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { requireDriverId } from "@/lib/auth";
import { unsubscribePush } from "@/lib/push";
import { PUSH_COOKIE } from "@/lib/push-cookie";
import { getAuth } from "@/lib/neon-auth";

export async function signOutAction(): Promise<void> {
  // Appareil partagé : plus de notifications de ce compte après la déconnexion.
  try {
    const jar = await cookies(), id = jar.get(PUSH_COOKIE)?.value;
    if (id) { await unsubscribePush(await requireDriverId(), id); jar.delete(PUSH_COOKIE); }
  } catch { /* la déconnexion ne doit jamais être bloquée */ }
  await getAuth().signOut();
  redirect("/connexion");
}
