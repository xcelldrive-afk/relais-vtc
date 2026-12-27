import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const guard = vi.fn();
const readiness = vi.fn();
const render = vi.fn();
vi.mock("@/lib/auth", () => ({ requireDriverId: () => guard() }));
vi.mock("@/lib/drivers/pilot-booking-page", () => ({ getPilotBookingPage: (id: string) => readiness(id) }));
vi.mock("@/lib/drivers/profile", () => ({ getProfile: async () => ({ companyName: "Recette", city: "Nantes", phone: null, slug: "recette" }) }));
vi.mock("@/lib/site-origin", () => ({ siteOrigin: async () => "https://recette.vercel.app" }));
vi.mock("@/lib/partners", () => ({ partnerQrSvg: (url: string) => render(url) }));
const { GET } = await import("./route");
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("RELAIS_PILOT", "1"); guard.mockResolvedValue("driver"); render.mockResolvedValue("<svg/>"); });
afterEach(() => vi.unstubAllEnvs());
describe("téléchargement du QR pilote", () => {
  it.each(["pending", "tariff_missing", "suspended", "unavailable"])("bloque un lien non prêt : %s", async (kind) => {
    readiness.mockResolvedValue({ kind });
    const response = await GET();
    expect(response.status).toBe(409);
    expect(render).not.toHaveBeenCalled();
  });
  it("génère le QR uniquement si la page de test est disponible", async () => {
    readiness.mockResolvedValue({ kind: "ready", slug: "recette", href: "/recette?vers=aeroport-nantes-atlantique" });
    const response = await GET();
    expect(response.status).toBe(200);
    expect(render).toHaveBeenCalledWith("https://recette.vercel.app/recette?o=qr");
  });
  it("ne change pas le comportement hors pilote", async () => {
    vi.stubEnv("RELAIS_PILOT", "0"); vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
    const response = await GET();
    expect(response.status).toBe(200);
    expect(readiness).not.toHaveBeenCalled();
  });
});
