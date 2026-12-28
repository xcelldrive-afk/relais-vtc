"use server";

import { redirect } from "next/navigation";
import { scheduleAlerts } from "@/lib/alerts";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field } from "@/lib/form-state";
import { cancelRide, confirmRequest, RideError } from "@/lib/rides/progress";
import { relayRide } from "@/lib/rides/relay";
import { releaseOrder } from "@/lib/orders/driver";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function run(form: FormData, act: (driverId: string, bookingId: string) => Promise<void>, done: string): Promise<never> {
  const driverId = await driverIdOrRedirect();
  const bookingId = field(form, "bookingId");
  if (!UUID.test(bookingId)) redirect("/espace/courses");
  try {
    await act(driverId, bookingId);
  } catch (e) {
    if (!(e instanceof RideError)) throw e;
    redirect(`/espace/courses/${bookingId}?suivi=${e.reason}`);
  }
  scheduleAlerts();
  redirect(`/espace/courses/${bookingId}?suivi=${done}`);
}

export async function confirmRequestAction(form: FormData): Promise<void> {
  await run(form, confirmRequest, "confirmee");
}

export async function refuseRequestAction(form: FormData): Promise<void> {
  await run(form, cancelRide, "refusee");
}

/** Course confirmée que le chauffeur ne peut plus faire : proposée tout de suite à tout le réseau. */
export async function relayRideAction(form: FormData): Promise<void> {
  await run(form, relayRide, "relais");
}

/** Course XCELL rendue : elle repart chez les autres chauffeurs proches et chez XCELL. */
export async function releaseOrderAction(form: FormData): Promise<void> {
  await run(form, releaseOrder, "passee");
}
