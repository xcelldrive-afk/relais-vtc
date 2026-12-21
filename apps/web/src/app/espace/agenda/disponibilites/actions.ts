"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { withUser } from "@/lib/db";
import { parseDeclaredWindow } from "@/lib/dispatch/declared-windows";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field, type FormState } from "@/lib/form-state";
import { isDriverPilot } from "@/lib/pilot-config";

const path = "/espace/agenda/disponibilites";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function addWindow(_prev: FormState, form: FormData): Promise<FormState> {
  if (!isDriverPilot(process.env)) notFound();
  const driver = await driverIdOrRedirect();
  const window = parseDeclaredWindow(field(form, "startsAt"), field(form, "endsAt"), new Date());
  if (!window) return { error: "Choisis des heures valides en heure de Paris : jusqu’à 24 h par créneau, à terminer dans les 31 prochains jours." };
  try {
    await withUser(driver, (sql) => [
      sql`INSERT INTO app.driver_dispatch_windows (driver_id, starts_at, ends_at)
          VALUES (${driver}, ${window.startsAt}::timestamptz, ${window.endsAt}::timestamptz)
          ON CONFLICT (driver_id, starts_at, ends_at) DO NOTHING`,
    ]);
  } catch {
    return { error: "Enregistrement impossible pour le moment." };
  }
  revalidatePath(path);
  return { info: "Créneau enregistré." };
}

export async function removeWindow(_prev: FormState, form: FormData): Promise<FormState> {
  if (!isDriverPilot(process.env)) notFound();
  const driver = await driverIdOrRedirect();
  const id = field(form, "window");
  if (!uuid.test(id)) return { error: "Créneau non reconnu." };
  try {
    await withUser(driver, (sql) => [
      sql`DELETE FROM app.driver_dispatch_windows WHERE id = ${id}::uuid AND driver_id = ${driver}::uuid`,
    ]);
  } catch {
    return { error: "Impossible de retirer ce créneau pour le moment." };
  }
  revalidatePath(path);
  return { info: "Créneau retiré." };
}
