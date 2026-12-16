"use server";

import { redirect } from "next/navigation";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field } from "@/lib/form-state";
import { advanceRide, cancelRide, RideError, takeRideMyself } from "@/lib/rides/progress";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Exécute l'action puis revient sur la fiche (jamais une adresse construite à partir d'autre chose qu'un identifiant). */
async function run(form: FormData, act: (driverId: string, bookingId: string) => Promise<void>, done?: string): Promise<never> {
  const driverId = await driverIdOrRedirect();
  const bookingId = field(form, "bookingId");
  const base = UUID.test(bookingId) ? `/espace/courses/${bookingId}` : "/espace/courses";
  let reason: string | null = null;
  try {
    await act(driverId, bookingId);
  } catch (e) {
    if (!(e instanceof RideError)) throw e;
    reason = e.reason;
  }
  if (!UUID.test(bookingId)) redirect(base);
  if (reason) redirect(`${base}?suivi=${reason}`);
  redirect(done ? `${base}?suivi=${done}` : base);
}

export async function advanceRideAction(form: FormData): Promise<void> {
  const step = field(form, "step");
  await run(form, (d, b) => advanceRide(d, b, step));
}

export async function takeRideAction(form: FormData): Promise<void> {
  await run(form, takeRideMyself);
}

export async function cancelRideAction(form: FormData): Promise<void> {
  await run(form, cancelRide, "annulee");
}
