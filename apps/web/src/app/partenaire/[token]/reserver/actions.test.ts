import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ partner: vi.fn(), estimate: vi.fn(), submit: vi.fn(), alerts: vi.fn() }));
vi.mock("@/lib/db", () => ({ sqlOwner: vi.fn(), withUser: vi.fn() }));
vi.mock("@/lib/alerts", () => ({ scheduleAlerts: m.alerts }));
vi.mock("@/lib/partner-portal", () => ({ getPortalPartner: m.partner }));
vi.mock("@/lib/public-booking", async (original) => ({ ...(await original<object>()), estimatePublicRide: m.estimate, submitPublicRequest: m.submit }));
const { PublicBookingError, PublicQuoteChanged } = await import("@/lib/public-booking");
const { bookArrivalAction, quoteArrivalsAction } = await import("./actions");

const place = { label: "Gare de Nantes", lon: -1.54, lat: 47.2 };
const ride = { pickup: place, dropoff: place, pickupAt: "2027-01-05T10:00", passengers: 2, luggage: 1 };
const row = { ...ride, clientName: "Test Fictif", phone: "+33600000011", email: "", message: "", requestId: "11111111-1111-4111-8111-111111111111", displayedQuote: { totalCents: 4000, routeSource: "ign" as const }, startedAt: "0" };
beforeEach(() => { vi.clearAllMocks(); m.partner.mockResolvedValue({ partner: "Hôtel Fictif", code: "HOTEL-1", company: "Fictif", slug: "fictif" }); });

it("un prix par ligne ; une ligne refusée n'arrête pas les autres", async () => {
  m.estimate.mockResolvedValueOnce({ totalCents: 4000, routeSource: "ign", instant: true }).mockRejectedValueOnce(new PublicBookingError("unavailable")).mockRejectedValueOnce(new Error("panne"));
  expect(await quoteArrivalsAction("a", [ride, ride, ride])).toEqual({ quotes: [{ totalCents: 4000, routeSource: "ign", instant: true }, { error: "Chauffeur absent à cette date." }, { error: "Prix indisponible. Réessayez." }] });
});
it("lien fermé ou tableau trop long : aucun calcul, aucun envoi", async () => {
  expect(await quoteArrivalsAction("b", Array(31).fill(ride))).toHaveProperty("error");
  m.partner.mockResolvedValue(null);
  expect(await quoteArrivalsAction("b", [ride])).toHaveProperty("error");
  expect(await bookArrivalAction("b", row)).toHaveProperty("error");
  expect(m.estimate).not.toHaveBeenCalled(); expect(m.submit).not.toHaveBeenCalled();
});
it("envoi : rattaché au partenaire du lien, jamais à celui écrit par le navigateur", async () => {
  m.submit.mockResolvedValue({ reference: "RV-1", trackingToken: "t" });
  expect(await bookArrivalAction("c", { ...row, partnerCode: "AUTRE", website: "x" } as typeof row)).toEqual({ reference: "RV-1", tracking: "t" });
  expect(m.submit).toHaveBeenCalledWith("fictif", expect.objectContaining({ partnerCode: "HOTEL-1", website: "", requestId: row.requestId }));
  expect(m.alerts).toHaveBeenCalledTimes(1);
});
it("prix changé : rien n'est créé sans nouvel accord ; panne : nouvel essai possible", async () => {
  m.submit.mockRejectedValueOnce(new PublicQuoteChanged({ totalCents: 5000, lines: [], distanceM: 1, durationS: 1, routeSource: "ign" }));
  expect(await bookArrivalAction("d", row)).toEqual({ totalCents: 5000, routeSource: "ign" });
  m.submit.mockRejectedValueOnce(new PublicBookingError("bot"));
  expect(await bookArrivalAction("d", row)).toMatchObject({ retry: true });
  m.submit.mockRejectedValueOnce(new Error("réseau"));
  expect(await bookArrivalAction("d", row)).toMatchObject({ retry: true });
  expect(await bookArrivalAction("d", { ...row, requestId: "" })).toHaveProperty("error");
});
