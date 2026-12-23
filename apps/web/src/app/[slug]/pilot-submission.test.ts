import { describe, expect, it, vi } from "vitest";
import { sendPilotSubmission, type PilotSubmission } from "./pilot-submission";
import type { RequestState } from "./actions";
const id = "9ee5df4f-2ac0-41fb-8a4c-9b444c0bbab3";
const form = (data: Record<string, string>) => { const f = new FormData(); for (const [k,v] of Object.entries(data)) f.set(k,v); return f; };
const original = () => form({ slug: "recette", ride: "trajet-fictif", displayedTotal: "4000", displayedRouteSource: "estimation", clientName: "Client fictif", phone: "0600000009", startedAt: "123456", message: "Test" });
const setup = (): PilotSubmission => ({ requestId: null, retry: null });

describe("reprise d’un envoi passager incertain", () => {
  it("perte de réseau : la nouvelle tentative réutilise exactement les champs et l'identifiant initiaux", async () => {
    const session = setup(); const uuid = vi.fn(() => id); const received: [string, string][] = [];
    const send = vi.fn(async (_previous: RequestState, data: FormData) => {
      received.push(...Array.from(data.entries()).map(([k,v])=>[k,String(v)] as [string,string]));
      if (send.mock.calls.length === 1) throw new Error("network interrupted");
      return { confirmationHref: "/recette/merci?ref=RV-1" };
    });
    const f = original(); const uncertain = await sendPilotSubmission(session, null, f, send, uuid);
    expect(uncertain).toMatchObject({ deliveryUnknown: true });
    expect(session.retry).not.toBeNull();
    const before = received.splice(0);
    f.set("phone", "0600000099");
    const result = await sendPilotSubmission(session, uncertain, form({ slug: "autre", ride: "autre trajet" }), send, uuid);
    expect(received).toEqual(before);
    expect(result).toEqual({ confirmationHref: "/recette/merci?ref=RV-1" });
    expect(session.retry).toBeNull(); expect(uuid).toHaveBeenCalledTimes(1);
  });
  it("erreur validée sans écriture : garde le même identifiant et autorise les corrections", async () => {
    const session = setup(); const send = vi.fn().mockResolvedValueOnce({ error: "Téléphone invalide" }).mockResolvedValueOnce({ confirmationHref: "/recette/merci" });
    const result = await sendPilotSubmission(session, null, original(), send, () => id);
    expect(result).toEqual({ error: "Téléphone invalide" }); expect(session.retry).toBeNull();
    const corrected = original(); corrected.set("phone", "0612345678");
    await sendPilotSubmission(session, result, corrected, send, () => { throw new Error("do not regenerate"); });
    expect(send.mock.calls[1]![1].get("phone")).toBe("0612345678");
    expect(send.mock.calls[1]![1].get("requestId")).toBe(id);
  });
  it("changement de prix suivi d'une coupure : conserve le dernier prix accepté mais marque l'envoi incertain", async () => {
    const session = setup(); const previous = { rideKey: "trajet-fictif", quoteUpdate: { totalCents: 5000, lines: [], routeSource: "estimation" as const } };
    const f = original(); f.set("displayedTotal", "5000");
    const result = await sendPilotSubmission(session, previous, f, vi.fn().mockRejectedValue(new Error("timeout")), () => id);
    expect(result).toMatchObject({ deliveryUnknown: true, quoteUpdate: previous.quoteUpdate, rideKey: previous.rideKey });
    expect(session.retry?.get("displayedTotal")).toBe("5000");
  });
  it("échec de validation après un prix actualisé : ne revient pas au prix précédent", async () => {
    const previous = { rideKey: "trajet-fictif", quoteUpdate: { totalCents: 5000, lines: [], routeSource: "estimation" as const } };
    const accepted = original(); accepted.set("displayedTotal", "5000");
    const result = await sendPilotSubmission(setup(), previous, accepted, vi.fn().mockResolvedValue({ error: "Téléphone invalide" }), () => id);
    expect(result).toMatchObject({ quoteUpdate: previous.quoteUpdate, error: "Téléphone invalide" });
  });
  it("si une demande incompatible a été retrouvée, aucun nouvel envoi n'est tenté", async () => {
    const session = setup(); const send = vi.fn().mockResolvedValue({ conflict: true, error: "Demande existante" });
    const conflict = await sendPilotSubmission(session, null, original(), send, () => id);
    expect(conflict).toMatchObject({ conflict: true });
    await sendPilotSubmission(session, conflict, original(), send, () => id);
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("identifiant impossible à générer : demande non envoyée, pas de verrou de reprise", async () => {
    const session = setup(); const send = vi.fn();
    const result = await sendPilotSubmission(session, null, original(), send, () => { throw new Error("crypto unavailable"); });
    expect(result).toMatchObject({ error: expect.stringContaining("pas été envoyée") });
    expect(result).not.toHaveProperty("deliveryUnknown"); expect(send).not.toHaveBeenCalled(); expect(session.retry).toBeNull();
  });
});
