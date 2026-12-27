import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const recipients = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => recipients }));
const { sendNewOfferEmails } = await import("./share-emails");

const rows = [
  { email: "c@exemple.fr", display_name: "Chauffeur C", body: "18/06 à 06:00 · Gare → Aéroport · pour toi 54,95 €" },
  { email: "f@exemple.fr", display_name: "Chauffeur F", body: "18/06 à 06:00 · Gare → Aéroport · pour toi 54,95 €" },
];

describe("sendNewOfferEmails", () => {
  beforeEach(() => {
    recipients.mockReset().mockResolvedValue(rows);
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://relais.example");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("sans clé Brevo : aucun envoi", async () => {
    vi.stubEnv("BREVO_API_KEY", "");
    const fetchFn = vi.fn();
    await expect(sendNewOfferEmails("s1", { fetchFn })).resolves.toEqual({ sent: 0 });
    expect(fetchFn).not.toHaveBeenCalled();
    expect(recipients).not.toHaveBeenCalled();
  });

  it("avec clé : un e-mail par destinataire, sans exposer les autres", async () => {
    vi.stubEnv("BREVO_API_KEY", "cle");
    vi.stubEnv("NOTIFY_FROM_EMAIL", "courses@relais.example");
    const fetchFn = vi.fn().mockResolvedValue(new Response(JSON.stringify({ messageIds: ["a", "b"] }), { status: 201 }));
    await expect(sendNewOfferEmails("s1", { fetchFn })).resolves.toEqual({ sent: 2 });
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init.headers["api-key"]).toBe("cle");
    const body = JSON.parse(init.body);
    expect(body.sender).toEqual({ email: "courses@relais.example", name: "Relais VTC" });
    expect(body.subject).toBe("Nouvelle course disponible");
    expect(body.messageVersions).toEqual([{ to: [{ email: "c@exemple.fr", name: "Chauffeur C" }] }, { to: [{ email: "f@exemple.fr", name: "Chauffeur F" }] }]);
    expect(body.textContent).toContain("https://relais.example/espace/propositions");
    expect(body.textContent).toContain("pour toi 54,95 €");
  });

  it("l'e-mail ne contient pas les adresses du client (seulement date, heure et montant)", async () => {
    vi.stubEnv("BREVO_API_KEY", "cle");
    vi.stubEnv("NOTIFY_FROM_EMAIL", "courses@relais.example");
    recipients.mockResolvedValue([{ email: "c@exemple.fr", display_name: "C", body: "18/06 à 06:00 · 12 rue des Lilas, Nantes → Aéroport Nantes Atlantique · pour toi 54,95 €" }]);
    const fetchFn = vi.fn().mockResolvedValue(new Response("{}", { status: 201 }));
    await sendNewOfferEmails("s1", { fetchFn });
    const body = JSON.parse(fetchFn.mock.calls[0]![1].body);
    for (const part of [body.textContent, body.htmlContent]) {
      expect(part).not.toContain("rue des Lilas");
      expect(part).not.toContain("Atlantique");
      expect(part).toContain("18/06 à 06:00");
      expect(part).toContain("pour toi 54,95 €");
    }
  });

  it("erreur Brevo : pas d'exception, journal sans adresse", async () => {
    vi.stubEnv("BREVO_API_KEY", "cle");
    vi.stubEnv("NOTIFY_FROM_EMAIL", "courses@relais.example");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchFn = vi.fn().mockResolvedValue(new Response("non", { status: 500 }));
    await expect(sendNewOfferEmails("s1", { fetchFn })).resolves.toEqual({ sent: 0 });
    expect(JSON.stringify(spy.mock.calls)).not.toContain("@exemple.fr");
    spy.mockRestore();
  });

  it("aucun destinataire : aucun appel", async () => {
    vi.stubEnv("BREVO_API_KEY", "cle");
    vi.stubEnv("NOTIFY_FROM_EMAIL", "courses@relais.example");
    recipients.mockResolvedValue([]);
    const fetchFn = vi.fn();
    await expect(sendNewOfferEmails("s1", { fetchFn })).resolves.toEqual({ sent: 0 });
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
