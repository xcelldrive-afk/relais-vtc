"use server";

import { revalidatePath } from "next/cache";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { scheduleAlerts } from "@/lib/alerts";
import { field, type FormState } from "@/lib/form-state";
import { cancelOrder, listOrders, offerOrderTo, OrderAdminError, setExternal } from "@/lib/orders/admin";
import { nearDriversOf } from "@/lib/orders/orders";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function run(form: FormData, act: (adminId: string, id: string) => Promise<string>): Promise<FormState> {
  const adminId = await adminIdOrNotFound(), id = field(form, "orderId");
  if (!UUID.test(id)) return { error: "Course introuvable." };
  try {
    const info = await act(adminId, id);
    scheduleAlerts();
    revalidatePath(`/admin/courses/${id}`);
    return { info };
  } catch (e) {
    if (e instanceof OrderAdminError) return { error: e.message };
    throw e;
  }
}

/** Dix chauffeurs de plus à chaque appui, du plus proche au plus loin, parmi ceux qui sont libres. */
export async function widenAction(_prev: FormState, form: FormData): Promise<FormState> {
  return run(form, async (adminId, id) => {
    const [o] = (await listOrders(adminId, id)) ?? [];
    if (!o) throw new OrderAdminError("Course introuvable.");
    const asked = new Set(o.offers.map((x) => x.slug)), near = (await nearDriversOf({ lon: o.pickupLon, lat: o.pickupLat }, 200)).filter((n) => !asked.has(n.slug));
    const n = near.length === 0 ? 0 : await offerOrderTo(adminId, id, near, true);
    return n === 0 ? "Aucun autre chauffeur libre à moins de 200 km. Appelle un confrère et saisis-le plus bas." : `Course proposée à ${n} chauffeur${n > 1 ? "s" : ""} de plus.`;
  });
}
export async function offerOneAction(_prev: FormState, form: FormData): Promise<FormState> {
  return run(form, async (adminId, id) => {
    const slug = field(form, "slug");
    if (!/^[a-z0-9-]{2,60}$/.test(slug)) throw new OrderAdminError("Choisis un chauffeur dans la liste.");
    if ((await offerOrderTo(adminId, id, [{ slug }], false)) === 0) throw new OrderAdminError("Ce chauffeur a déjà la proposition, ou sa fiche n’est pas validée.");
    return "C’est envoyé. Il reste libre de refuser.";
  });
}
export async function externalAction(_prev: FormState, form: FormData): Promise<FormState> {
  return run(form, async (adminId, id) => {
    await setExternal(adminId, id, { company: field(form, "company"), phone: field(form, "phone"), vehicle: field(form, "vehicle"), plate: field(form, "plate") }, field(form, "checked") === "oui");
    return "Chauffeur enregistré. Le client voit son nom, son téléphone et sa voiture.";
  });
}
export async function cancelOrderAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (field(form, "confirm") !== "oui") return { error: "Coche la case pour confirmer." };
  return run(form, async (adminId, id) => { await cancelOrder(adminId, id); return "Course annulée. Si le client a laissé un e-mail, il est prévenu ; appelle-le aussi."; });
}
