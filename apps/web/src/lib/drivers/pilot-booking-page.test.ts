import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";
const db = createFakeDb();
const publicDriver = vi.fn();
vi.mock("@/lib/db", () => ({ withUser: (...args: Parameters<typeof db.withUser>) => db.withUser(...args) }));
vi.mock("@/lib/public-booking", () => ({ getPublicDriver: (slug: string) => publicDriver(slug) }));
const { getPilotBookingPage } = await import("./pilot-booking-page");
const D = "11111111-1111-1111-1111-111111111111";
const slug = "recette-nantes";
const driver = (status: string, tariff: boolean) => [{ slug, status, tariff }];
beforeEach(() => { db.reset(); publicDriver.mockReset(); });

describe("préparation de la page pilote chauffeur", () => {
  it.each([["pending", true, "pending"], ["verified", false, "tariff_missing"], ["suspended", true, "suspended"]] as const)("%s / grille %s : état %s, sans lien", async (status, tariff, kind) => {
    db.replies.push([driver(status, tariff)]);
    expect(await getPilotBookingPage(D)).toEqual({ kind, slug });
    expect(publicDriver).not.toHaveBeenCalled();
    expect(db.calls[0]!.userId).toBe(D);
    expect(db.calls[0]!.queries[0]!.values).toContain(D);
  });
  it("fiche vérifiée et tarif, mais page introuvable : ne propose pas de lien", async () => {
    db.replies.push([driver("verified", true)]);
    publicDriver.mockResolvedValue(null);
    expect(await getPilotBookingPage(D)).toEqual({ kind: "unavailable", slug });
  });
  it("la fonction publique indisponible ne fait pas planter l'écran", async () => {
    db.replies.push([driver("verified", true)]);
    publicDriver.mockRejectedValue(new Error("internal SQL error"));
    expect(await getPilotBookingPage(D)).toEqual({ kind: "unavailable", slug });
  });
  it("fiche absente : ne divulgue aucun lien", async () => {
    db.replies.push([[]]);
    expect(await getPilotBookingPage(D)).toEqual({ kind: "missing" });
    expect(publicDriver).not.toHaveBeenCalled();
  });
  it("page effectivement accessible : lien de recette relatif et trajet prérempli", async () => {
    db.replies.push([driver("verified", true)]);
    publicDriver.mockResolvedValue({ slug });
    expect(await getPilotBookingPage(D)).toEqual({ kind: "ready", slug, href: `/${slug}?vers=aeroport-nantes-atlantique` });
    expect(publicDriver).toHaveBeenCalledWith(slug);
  });
});
