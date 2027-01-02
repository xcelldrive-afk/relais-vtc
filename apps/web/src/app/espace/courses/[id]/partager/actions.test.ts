import { beforeEach, describe, expect, it, vi } from "vitest";

const driverIdOrRedirect = vi.fn();
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: () => driverIdOrRedirect() }));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const lib = { shareBooking: vi.fn(), findColleagues: vi.fn(), cancelShare: vi.fn() };
vi.mock("@/lib/sharing/shares", async (orig) => ({
  ...(await orig<typeof import("@/lib/sharing/shares")>()),
  shareBooking: (...a: unknown[]) => lib.shareBooking(...a),
  findColleagues: (...a: unknown[]) => lib.findColleagues(...a),
  cancelShare: (...a: unknown[]) => lib.cancelShare(...a),
}));

const sendNewOfferEmails = vi.fn();
vi.mock("@/lib/email/share-emails", () => ({ sendNewOfferEmails: (...a: unknown[]) => sendNewOfferEmails(...a) }));

const { searchColleaguesAction, shareAction } = await import("./actions");
const { ShareError } = await import("@/lib/sharing/shares");

const BK = "22222222-2222-2222-2222-222222222222";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

beforeEach(() => {
  vi.clearAllMocks();
  driverIdOrRedirect.mockResolvedValue("d1");
});

describe("shareAction", () => {
  it("zéro explicite est transmis au serveur", async () => {
    lib.shareBooking.mockResolvedValue({ shareId: "s1" });
    await expect(shareAction(null, form({ bookingId: BK, target: "network", commission: "0" }))).rejects.toThrow("REDIRECT");
    expect(lib.shareBooking).toHaveBeenCalledWith("d1", { bookingId: BK, toDriverId: null, commissionBp: 0 });
  });
  it.each(["", " ", "0x0", "0e0", "NaN", "5.123456"])("refuse la valeur non explicite %j", async commission => {
    await expect(shareAction(null, form({ bookingId: BK, target: "network", commission }))).resolves.toMatchObject({ error: expect.any(String) });
    expect(lib.shareBooking).not.toHaveBeenCalled();
  });
  it("réussite au réseau : redirige vers la course", async () => {
    lib.shareBooking.mockResolvedValue({ shareId: "s1" });
    await expect(shareAction(null, form({ bookingId: BK, target: "network", commission: "15" }))).rejects.toThrow(`REDIRECT:/espace/courses/${BK}?partagee=1`);
    expect(lib.shareBooking).toHaveBeenCalledWith("d1", { bookingId: BK, toDriverId: null, commissionBp: 1500 });
  });

  it("à un collègue : son identifiant est transmis", async () => {
    lib.shareBooking.mockResolvedValue({ shareId: "s1" });
    await expect(shareAction(null, form({ bookingId: BK, target: "colleague", colleagueId: "c1", commission: "10" }))).rejects.toThrow("REDIRECT");
    expect(lib.shareBooking).toHaveBeenCalledWith("d1", { bookingId: BK, toDriverId: "c1", commissionBp: 1000 });
  });

  it("envoie l'e-mail « Nouvelle course disponible »", async () => {
    lib.shareBooking.mockResolvedValue({ shareId: "s9" });
    sendNewOfferEmails.mockResolvedValue({ sent: 2 });
    await expect(shareAction(null, form({ bookingId: BK, target: "network", commission: "10" }))).rejects.toThrow("REDIRECT");
    expect(sendNewOfferEmails).toHaveBeenCalledWith("s9");
  });

  it("e-mail en échec : le partage réussit quand même", async () => {
    lib.shareBooking.mockResolvedValue({ shareId: "s9" });
    sendNewOfferEmails.mockRejectedValue(new Error("Brevo en panne"));
    await expect(shareAction(null, form({ bookingId: BK, target: "network", commission: "10" }))).rejects.toThrow(`REDIRECT:/espace/courses/${BK}?partagee=1`);
  });

  it("collègue non choisi : message", async () => {
    await expect(shareAction(null, form({ bookingId: BK, target: "colleague", commission: "10" }))).resolves.toEqual({ error: "Choisis un collègue dans la liste." });
  });

  it.each([
    ["not_verified", "Ta fiche doit être vérifiée par XCELL pour partager et recevoir des courses."],
    ["too_late", "La course commence dans moins d'une heure : appelle directement un collègue."],
    ["not_shareable", "Cette course ne peut plus être partagée."],
  ] as const)("%s → message", async (reason, message) => {
    lib.shareBooking.mockRejectedValue(new ShareError(reason));
    await expect(shareAction(null, form({ bookingId: BK, target: "network", commission: "10" }))).resolves.toEqual({ error: message });
  });
});

describe("searchColleaguesAction", () => {
  it("1 caractère : rien", async () => {
    lib.findColleagues.mockResolvedValue([]);
    await expect(searchColleaguesAction("t")).resolves.toEqual([]);
  });
});
