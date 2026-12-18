import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { getBooking, listBookingsView, listUpcomingBookings, parsePage, parseView } = await import("./list");

const D = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const row = {
  is_owner: true,
  share_commission_bp: null,
  id: B, reference: "RV-2612-000001", pickup_at: "2026-12-18T05:00:00.000Z", pickup_address: "Gare de Nantes",
  dropoff_address: "Aéroport", status: "confirmed", total_cents: "5800", client_name: "Sophie Leroy",
};

beforeEach(() => db.reset());

describe("listUpcomingBookings", () => {
  it("convertit les montants et les dates, tri par la base", async () => {
    db.replies.push([[row]]);
    const list = await listUpcomingBookings(D, new Date("2026-12-16T13:00:00Z"));
    expect(list).toEqual([
      { id: B, reference: "RV-2612-000001", pickupAt: new Date("2026-12-18T05:00:00.000Z"), pickupAddress: "Gare de Nantes", dropoffAddress: "Aéroport", status: "confirmed", totalCents: 5800, clientName: "Sophie Leroy", isOwner: true },
    ]);
    const q = db.calls[0]!.queries[0]!;
    expect(q.text).toContain("ORDER BY b.pickup_at");
    expect(q.text).toContain("LIMIT 100");
  });
});

describe("courses de plateforme", () => {
  it("liste : la plateforme est indiquée (pas de client dans le fichier)", async () => {
    db.replies.push([[{ ...row, client_name: null, platform: "welcome_pickups" }]]);
    const [s] = await listUpcomingBookings(D, new Date("2026-12-16T13:00:00Z"));
    expect(s).toMatchObject({ clientName: null, platform: "welcome_pickups" });
    expect(db.calls[0]!.queries[0]!.text).toContain("b.platform");
  });
  it("liste : mission d'assistance avec son dossier", async () => {
    db.replies.push([[{ ...row, client_name: null, file_number: "DOS-123" }]]);
    const [s] = await listUpcomingBookings(D, new Date("2026-12-16T13:00:00Z"));
    expect(s).toMatchObject({ fileNumber: "DOS-123" });
    expect(db.calls[0]!.queries[0]!.text).toContain("b.file_number");
  });
  it("fiche : mission d'assistance (assisteur, dossier, paiement)", async () => {
    db.replies.push([
      [{ ...row, client_name: null, source: "assistance", file_number: "DOS-123", assistance_company: "Assisteur Fictif", assistance_paid_on: "2026-12-17", passengers: 1, luggage: 0, driver_notes: null, owner_driver_id: D, breakdown: {} }],
      [{ full_name: "M. Bénéficiaire", phone: null }],
      [],
      [],
    ]);
    const d = await getBooking(D, B);
    expect(d).toMatchObject({ source: "assistance", fileNumber: "DOS-123", assistanceCompany: "Assisteur Fictif", assistancePaidOn: "2026-12-17" });
    expect(db.calls[0]!.queries[0]!.text).toContain("LEFT JOIN app.assistance_companies");
  });
  it("vues : la plateforme est lue partout", async () => {
    for (const view of ["a-venir", "a-traiter", "passees"] as const) {
      db.reset();
      db.replies.push([[]]);
      await listBookingsView(D, { view }, new Date("2026-12-16T13:00:00Z"));
      expect(db.calls[0]!.queries[0]!.text).toContain("b.platform");
      expect(db.calls[0]!.queries[0]!.text).toContain("b.file_number");
    }
  });
  it("fiche : plateforme et référence", async () => {
    db.replies.push([
      [{ ...row, client_name: null, platform: "booking_taxi", platform_ref: "BT-4471", passengers: 1, luggage: 0, driver_notes: null, source: "platform", owner_driver_id: D, breakdown: { source: "platform" } }],
      [{ full_name: "John Smith", phone: null }],
      [],
      [],
    ]);
    const d = await getBooking(D, B);
    expect(d).toMatchObject({ source: "platform", platform: "booking_taxi", platformRef: "BT-4471", passengerName: "John Smith", lines: [] });
  });
});

describe("listUpcomingBookings : course roulée pour un collègue", () => {
  it("montre le net du chauffeur, jamais le prix payé par le client du collègue", async () => {
    db.replies.push([[{ ...row, total_cents: "7000", is_owner: false, share_commission_bp: 1500, client_name: null }]]);
    const [b] = await listUpcomingBookings(D, new Date("2026-12-16T13:00:00Z"));
    expect(b!.totalCents).toBe(5495);
    expect(b!.isOwner).toBe(false);
  });
});

describe("getBooking", () => {
  it("identifiant invalide : null sans requête", async () => {
    await expect(getBooking(D, "pas-un-id")).resolves.toBeNull();
    expect(db.calls).toHaveLength(0);
  });

  it("course d'un autre chauffeur (aucune ligne) : null", async () => {
    db.replies.push([[], [], [], []]);
    await expect(getBooking(D, B)).resolves.toBeNull();
  });

  it("lit le passager par app.booking_passenger et assemble le détail", async () => {
    db.replies.push([
      [{ ...row, passengers: 2, luggage: 3, driver_notes: "Vol AF 7731", source: "own", owner_driver_id: D, breakdown: { lines: [{ label: "Prise en charge", cents: 800 }] } }],
      [{ full_name: "Sophie Leroy", phone: "+33612345678" }],
      [{ kind: "child_seat", quantity: 1 }],
      [{ make: "Peugeot", model: "508" }],
    ]);
    const d = await getBooking(D, B);
    expect(db.calls[0]!.queries[1]!.text).toContain("app.booking_passenger(");
    expect(d).toMatchObject({
      passengerName: "Sophie Leroy", passengerPhone: "+33612345678", passengers: 2, luggage: 3,
      options: { child_seat: 1 }, lines: [{ label: "Prise en charge", cents: 800 }], notes: "Vol AF 7731", vehicleLabel: "Peugeot 508", totalCents: 5800,
      source: "own", isOwner: true,
    });
  });

  it("chauffeur qui roule : assignedToMe", async () => {
    db.replies.push([[{ ...row, passengers: 1, luggage: 0, driver_notes: null, breakdown: {}, owner_driver_id: "autre", assigned_driver_id: D }], [], [], []]);
    await expect(getBooking(D, B)).resolves.toMatchObject({ isOwner: false, assignedToMe: true });
  });

  it("message du client (demande en ligne)", async () => {
    db.replies.push([[{ ...row, passengers: 1, luggage: 0, driver_notes: null, breakdown: {}, owner_driver_id: D, assigned_driver_id: null, client_message: "Vol AF 123" }], [], [], []]);
    await expect(getBooking(D, B)).resolves.toMatchObject({ clientMessage: "Vol AF 123" });
  });

  it("partenaire apporteur : visible du détenteur seulement", async () => {
    const base = { ...row, passengers: 1, luggage: 0, driver_notes: null, breakdown: {}, partner_id: "p1", partner_name: "Hôtel du Port", partner_commission_bp: 1000 };
    db.replies.push([[{ ...base, owner_driver_id: D }], [], [], []]);
    await expect(getBooking(D, B)).resolves.toMatchObject({ partner: { id: "p1", name: "Hôtel du Port", commissionBp: 1000 } });
    db.replies.push([[{ ...base, owner_driver_id: "autre", assigned_driver_id: D }], [], [], []]);
    await expect(getBooking(D, B)).resolves.toMatchObject({ partner: null });
    db.replies.push([[{ ...row, passengers: 1, luggage: 0, driver_notes: null, breakdown: {}, owner_driver_id: D }], [], [], []]);
    await expect(getBooking(D, B)).resolves.toMatchObject({ partner: null });
  });

  it("jeton de suivi du client : détenteur seulement", async () => {
    const base = { ...row, passengers: 1, luggage: 0, driver_notes: null, breakdown: {}, tracking_token: "AbCdEfGhIjKlMnOpQrStUv_-" };
    db.replies.push([[{ ...base, owner_driver_id: D }], [], [], []]);
    await expect(getBooking(D, B)).resolves.toMatchObject({ trackingToken: "AbCdEfGhIjKlMnOpQrStUv_-" });
    db.replies.push([[{ ...base, owner_driver_id: "autre", assigned_driver_id: D }], [], [], []]);
    await expect(getBooking(D, B)).resolves.toMatchObject({ trackingToken: null });
  });

  it("course pas encore prise : assignedToMe faux", async () => {
    db.replies.push([[{ ...row, passengers: 1, luggage: 0, driver_notes: null, breakdown: {}, owner_driver_id: D, assigned_driver_id: null }], [], [], []]);
    await expect(getBooking(D, B)).resolves.toMatchObject({ isOwner: true, assignedToMe: false });
  });

  it("sans véhicule : « votre chauffeur »", async () => {
    db.replies.push([[{ ...row, passengers: 1, luggage: 0, driver_notes: null, breakdown: {} }], [], [], []]);
    await expect(getBooking(D, B)).resolves.toMatchObject({ vehicleLabel: "votre chauffeur", passengerName: null, lines: [] });
  });
});

describe("parseView et parsePage", () => {
  it.each([[undefined, "a-venir"], ["a-traiter", "a-traiter"], ["passees", "passees"], ["xx", "a-venir"]])("vue %j → %s", (v, e) => {
    expect(parseView(v as string | undefined)).toBe(e);
  });
  it.each([[undefined, 1], ["0", 1], ["-3", 1], ["abc", 1], ["2", 2], ["2.5", 1], ["9999", 500]])("page %j → %d", (v, e) => {
    expect(parsePage(v as string | undefined)).toBe(e);
  });
});

describe("listBookingsView", () => {
  const NOW = new Date("2026-12-17T18:00:00Z");

  it("à venir : depuis 6 h avant maintenant, sans annulées, ordre croissant", async () => {
    db.replies.push([[row]]);
    const r = await listBookingsView(D, { view: "a-venir" }, NOW);
    const q = db.calls[0]!.queries[0]!;
    expect(q.text).toContain("<> 'cancelled'");
    expect(q.text).toContain("ORDER BY b.pickup_at ASC");
    expect(q.values).toContain("2026-12-17T12:00:00.000Z");
    expect(r.items[0]).toMatchObject({ id: B, totalCents: 5800 });
  });

  it("à traiter : courses du détenteur, demande ou devis, à venir", async () => {
    db.replies.push([[]]);
    await listBookingsView(D, { view: "a-traiter" }, NOW);
    const q = db.calls[0]!.queries[0]!;
    expect(q.text).toContain("b.status IN ('draft', 'quoted')");
    expect(q.text).toContain("b.owner_driver_id =");
    expect(q.values).toContain(NOW.toISOString());
  });

  it("passées : ordre décroissant, 30 par page, page suivante détectée", async () => {
    db.replies.push([Array.from({ length: 31 }, (_, i) => ({ ...row, id: `b${i}` }))]);
    const r = await listBookingsView(D, { view: "passees", page: 2 }, NOW);
    const q = db.calls[0]!.queries[0]!;
    expect(q.text).toContain("ORDER BY b.pickup_at DESC");
    expect(q.values).toEqual(expect.arrayContaining([31, 30]));
    expect(r.items).toHaveLength(30);
    expect(r.hasMore).toBe(true);
  });

  it("recherche : % et _ échappés ; vide : pas de filtre", async () => {
    db.replies.push([[]]);
    await listBookingsView(D, { view: "passees", q: " 50%_x " }, NOW);
    expect(db.calls[0]!.queries[0]!.values).toContain("%50\\%\\_x%");
    db.replies.push([[]]);
    await listBookingsView(D, { view: "passees", q: "  " }, NOW);
    expect(db.calls[1]!.queries[0]!.values).toContain(null);
  });

  it("collègue : montant net", async () => {
    db.replies.push([[{ ...row, is_owner: false, share_commission_bp: 1500, total_cents: "7000", client_name: null }]]);
    const r = await listBookingsView(D, { view: "a-venir" }, NOW);
    expect(r.items[0]).toMatchObject({ isOwner: false, totalCents: 5495, clientName: null });
  });
});
