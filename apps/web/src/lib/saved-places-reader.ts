import "server-only";
import { getCurrentUser } from "@/lib/auth";
import { passengerIdentity } from "@/lib/passenger-identity";
import { hasFullApp } from "@/lib/pilot-config";
import type { SavedPlace } from "@/lib/saved-places";
import { savedPlaces } from "@/lib/saved-places-server";

/** Adresses du passager connecté. `null` : pas de compte vérifié, ou lecture en panne ; la réservation continue sans elles. */
export async function readSavedPlaces(): Promise<SavedPlace[] | null> {
  if (!hasFullApp(process.env)) return null;
  try {
    const me = passengerIdentity(await getCurrentUser());
    return me ? await savedPlaces(me.id) : null;
  } catch { return null; }
}
