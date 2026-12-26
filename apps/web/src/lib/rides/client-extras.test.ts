import { beforeEach, expect, it, vi } from "vitest";

const rows = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => (...a: unknown[]) => rows(...a) }));
const { clientIcs, getClientEvent, getRebook, googleEventUrl } = await import("./client-extras");
const token = "AbCdEfGhIjKlMnOpQrStUv_-", now = new Date("2026-12-26T10:00:00Z"), url = "https://exemple.test/suivi/x";
const row = (o: Record<string, unknown> = {}) => ({
  reference: "RV-2612-000042", status: "confirmed", source: "public", pickup_at: "2026-12-28T07:30:00Z", duration_s: 1800, slug: "chauffeur-fictif", company: "Chauffeur; Fictif", passengers: 2, luggage: 1,
  pickup_address: "Gare de Nantes", dropoff_address: "Aéroport", from_lon: -1.54, from_lat: 47.21, to_lon: -1.6, to_lat: 47.15, ...o,
});
beforeEach(() => rows.mockReset());

it("agenda : course confirmée et à venir seulement", async () => {
  for (const [o, ok] of [[{}, true], [{ status: "accepted" }, true], [{ status: "draft" }, false], [{ status: "cancelled" }, false], [{ pickup_at: "2026-12-26T09:00:00Z" }, false]] as const) {
    rows.mockResolvedValue([row(o)]);
    expect(!!(await getClientEvent(token, now)), JSON.stringify(o)).toBe(ok);
  }
  rows.mockClear();
  expect(await getClientEvent("court", now)).toBeNull();
  expect(rows).not.toHaveBeenCalled();
});
it("fichier : heures UTC, identifiant stable, rappel, texte échappé, sans téléphone ni prix", async () => {
  rows.mockResolvedValue([row()]);
  const e = (await getClientEvent(token, now))!, ics = clientIcs(e, url, now).replace(/\r\n /g, "");
  for (const l of ["UID:RV-2612-000042@relais-vtc-client", "DTSTART:20261228T073000Z", "DTEND:20261228T080000Z", "SUMMARY:Chauffeur VTC : Chauffeur\\; Fictif", "TRIGGER:-PT2H", `URL:${url}`]) expect(ics).toContain(`${l}\r\n`);
  expect(ics).not.toMatch(/€|\+33/);
  const g = new URL(googleEventUrl(e, url));
  expect([g.hostname, g.searchParams.get("dates"), g.searchParams.get("location")]).toEqual(["calendar.google.com", "20261228T073000Z/20261228T080000Z", "Gare de Nantes"]);
});
it("réserver à nouveau : adresses reprises ou inversées, chez le détenteur", async () => {
  rows.mockResolvedValue([row({ status: "completed" })]);
  expect(await getRebook(token, false)).toMatchObject({ slug: "chauffeur-fictif", from: { label: "Gare de Nantes" }, to: { label: "Aéroport" }, passengers: 2 });
  expect(await getRebook(token, true)).toMatchObject({ from: { label: "Aéroport", lat: 47.15 }, to: { label: "Gare de Nantes" } });
});
it("réserver à nouveau : ni client de plateforme ou d'assistance, ni demande, ni adresse sans position", async () => {
  for (const o of [{ source: "platform" }, { source: "assistance" }, { status: "draft" }, { status: "cancelled" }, { from_lon: null, from_lat: null }]) {
    rows.mockResolvedValue([row(o)]);
    expect(await getRebook(token, false), JSON.stringify(o)).toBeNull();
  }
});
