import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";
const db = createFakeDb();
const publicDriver = vi.fn();
vi.mock("@/lib/db", () => ({ withUser: (...args: Parameters<typeof db.withUser>) => db.withUser(...args) }));
vi.mock("@/lib/public-booking", () => ({ getPublicDriver: (slug: string) => publicDriver(slug) }));
const { getAdminPilotReadiness } = await import("./admin-pilot-readiness");
const ADMIN = "11111111-1111-4111-8111-111111111111";
const driver = (slug: string, status = "verified") => ({ id: slug, company_name: `Fiche ${slug}`, slug, status });
const checks = { public_profile: true, availability: true, booking_request: true, replay: true, once: true, attempts: true, tracking: true };
beforeEach(() => { db.reset(); publicDriver.mockReset(); });

describe("diagnostic administrateur pilote", () => {
  it("refus de la liste administrateur : aucune vérification publique", async () => {
    db.replies.push(new Error("42501"));
    await expect(getAdminPilotReadiness(ADMIN)).rejects.toThrow("42501");
    expect(publicDriver).not.toHaveBeenCalled();
  });
  it("différencie compte en attente, suspendu, grille absente, indisponibilité technique et page accessible", async () => {
    db.replies.push([[driver("pending", "pending"), driver("suspended", "suspended"), driver("no-tariff"), driver("broken"), driver("ready")], [checks]]);
    publicDriver.mockImplementation(async (slug) => {
      if (slug === "broken") throw new Error("SQL privé");
      return slug === "ready" ? { slug } : null;
    });
    const result = await getAdminPilotReadiness(ADMIN);
    expect(result.items.map(x => [x.slug, x.state, x.canTry])).toEqual([["pending", "pending", false], ["suspended", "suspended", false], ["no-tariff", "missing_tariff", false], ["broken", "unavailable", false], ["ready", "ready", true]]);
    expect(result.counts).toEqual({ pending: 1, suspended: 1, missing_tariff: 1, unavailable: 1, ready: 1 });
    expect(JSON.stringify(result)).not.toContain("SQL privé");
    expect(publicDriver.mock.calls.flat()).toEqual(["no-tariff", "broken", "ready"]);
    expect(db.calls[0]!.userId).toBe(ADMIN);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.admin_list_drivers");
    expect(db.calls[0]!.queries[0]!.text).not.toMatch(/email|phone|display_name|siret/);
    expect(db.calls[0]!.queries[1]!.text).toContain("public_booking_replay(uuid,text)");
    expect(db.calls[0]!.queries[1]!.text).not.toMatch(/INSERT|UPDATE|DELETE/i);
  });
  it("n’ouvre pas le test si la protection anti-doublon n’existe pas", async () => {
    db.replies.push([[driver("ready")], [{ ...checks, replay: false, once: false }]]);
    publicDriver.mockResolvedValue({ slug: "ready" });
    const result = await getAdminPilotReadiness(ADMIN);
    expect(result.technicalReady).toBe(false);
    expect(result.items[0]).toMatchObject({ state: "ready", canTry: false });
  });
  it("fonction de profil absente : ne tente aucun appel public et ne marque aucune fiche prête", async () => {
    db.replies.push([[driver("ready")], [{ ...checks, public_profile: false }]]);
    const result = await getAdminPilotReadiness(ADMIN);
    expect(result.items[0]).toMatchObject({ state: "unavailable", canTry: false });
    expect(publicDriver).not.toHaveBeenCalled();
  });
  it("bornes visibles : au-delà de 50, vérifie uniquement les 50 chargés", async () => {
    db.replies.push([Array.from({ length: 51 }, (_, i) => driver(`driver-${i}`)), [checks]]);
    publicDriver.mockImplementation(async (slug) => ({ slug }));
    const result = await getAdminPilotReadiness(ADMIN);
    expect(result.truncated).toBe(true);
    expect(result.items).toHaveLength(50);
    expect(result.counts.ready).toBe(50);
    expect(publicDriver).toHaveBeenCalledTimes(50);
  });
  it("contrôles techniques incomplets : échec explicite, pas de faux statut", async () => {
    db.replies.push([[driver("ready")], []]);
    await expect(getAdminPilotReadiness(ADMIN)).rejects.toThrow(/contrôles/i);
    expect(publicDriver).not.toHaveBeenCalled();
  });
});
