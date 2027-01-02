"use server";

import { redirect } from "next/navigation";
import { scheduleAlerts } from "@/lib/alerts";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field } from "@/lib/form-state";
import { advanceRide, cancelRide, RideError, takeRideMyself } from "@/lib/rides/progress";
import { billWaiting } from "@/lib/rides/waiting";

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
  scheduleAlerts();
  redirect(done ? `${base}?suivi=${done}` : base);
}

export async function advanceRideAction(form: FormData): Promise<void> {
  const step = field(form, "step");
  await run(form, (d, b) => advanceRide(d, b, step));
}

/** Même contrôle que la fiche, mais reste sur l'écran de conduite jusqu'à la fin de la course. */
export async function advanceDrivingAction(form: FormData): Promise<void> {
  const step = field(form, "step"), bookingId = field(form, "bookingId");
  const driverId = await driverIdOrRedirect();
  let reason: string | null = null;
  try {
    await advanceRide(driverId, bookingId, step);
  } catch (e) {
    if (!(e instanceof RideError)) throw e;
    reason = e.reason;
  }
  if (reason) redirect(`/espace/conduite?suivi=${reason}`);
  if (step === "completed") scheduleAlerts();
  redirect(step === "completed" && UUID.test(bookingId) ? `/espace/courses/${bookingId}` : "/espace/conduite");
}

/** Facturer ou offrir l'attente, depuis la fiche ou l'écran de conduite. */
export async function billWaitingAction(form: FormData): Promise<void> {
  const bill = field(form, "bill") === "oui", bookingId = field(form, "bookingId");
  if (field(form, "from") !== "conduite") return run(form, (d, b) => billWaiting(d, b, bill));
  const driverId = await driverIdOrRedirect();
  let failed = false;
  try {
    await billWaiting(driverId, bookingId, bill);
  } catch (e) {
    if (!(e instanceof RideError)) throw e;
    failed = true;
  }
  redirect(failed ? "/espace/conduite?suivi=not_allowed" : "/espace/conduite");
}

export async function takeRideAction(form: FormData): Promise<void> {
  await run(form, takeRideMyself);
}

export async function cancelRideAction(form: FormData): Promise<void> {
  await run(form, cancelRide, "annulee");
}
