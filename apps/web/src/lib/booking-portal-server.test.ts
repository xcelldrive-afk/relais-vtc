import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Only external boundaries are replaced. Identity checks, pilot flags, directory
// mapping and reservation decisions below use the actual application modules.
const fake = vi.hoisted(() => ({
  session: vi.fn(),
  link: vi.fn(),
  driver: vi.fn(),
  query: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ getCurrentUser: fake.session }));
vi.mock("@/lib/client-links", () => ({ passengerClientLink: fake.link }));
vi.mock("@/lib/public-booking", () => ({ getPublicDriver: fake.driver }));
vi.mock("@/lib/db", () => ({ sqlOwner: () => fake.query }));

import { readBookingAccount, readBookingChoices, readBookingContext } from "./booking-portal-server";
import { PILOT_BRANCH } from "./pilot-config";

const person = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Camille Test",
  email: "camille@example.test",
  emailVerified: true,
  verifiedPhone: "+33600000000",
};
const directDriver = {
  slug: "referent-test", company: "Chauffeur fictif", city: "Nantes",
  vehicleLabel: "Berline test", vehicleCategory: "berline", seats: 4,
  tariff: { minimumCents: 4500 }, options: {}, photoKey: "private-fixture-key",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", PILOT_BRANCH);
  vi.stubEnv("RELAIS_PILOT", "1");
  vi.stubEnv("RELAIS_APP_COMPLETE", "0");
  vi.stubEnv("RELAIS_PILOT_ACCOUNT_BOOKING", "0");
  // Unexpected external boundary reads fail closed.
  fake.session.mockRejectedValue(new Error("Unexpected authentication"));
  fake.link.mockRejectedValue(new Error("Unexpected link lookup"));
  fake.driver.mockRejectedValue(new Error("Unexpected driver lookup"));
  fake.query.mockRejectedValue(new Error("Unexpected directory query"));
});
afterEach(() => vi.unstubAllEnvs());

describe("identité et compte de réservation côté serveur", () => {
  it("reste invité hors application complète, sans dépendre de l'authentification", async () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
    vi.stubEnv("RELAIS_PILOT", "0");
    expect(await readBookingContext()).toEqual({ account: { kind: "guest" } });
    expect(fake.session).not.toHaveBeenCalled();
  });

  it("reconnaît une absence de session confirmée", async () => {
    fake.session.mockResolvedValue(null);
    expect(await readBookingAccount()).toEqual({ kind: "guest" });
    expect(fake.link).not.toHaveBeenCalled();
  });

  it("ne transforme pas une panne Auth en réservation anonyme", async () => {
    const account = await readBookingAccount();
    expect(account).toEqual({ kind: "unavailable" });
    expect(await readBookingChoices(account)).toEqual([]);
    expect(fake.query).not.toHaveBeenCalled();
  });

  it("n'accorde ni rattachement ni accès au comparateur à une identité non vérifiée", async () => {
    fake.session.mockResolvedValue({ ...person, emailVerified: false, verifiedPhone: undefined });
    const result = await readBookingContext();
    expect(result).toEqual({ account: { kind: "unverified" } });
    expect(await readBookingChoices(result.account)).toEqual([]);
    expect(fake.link).not.toHaveBeenCalled();
    expect(fake.query).not.toHaveBeenCalled();
  });

  it("restreint les coordonnées préremplies à l'identité réellement vérifiée", async () => {
    fake.session.mockResolvedValue({ ...person, emailVerified: false });
    fake.link.mockResolvedValue({ slug: "referent-test" });
    expect(await readBookingContext()).toEqual({
      account: { kind: "linked", slug: "referent-test" },
      contact: { clientName: "Camille Test", email: "", phone: person.verifiedPhone },
    });
    expect(fake.link).toHaveBeenCalledWith(person.id);
  });

  it("préserve la distinction entre compte vérifié autonome et historique non activé", async () => {
    fake.session.mockResolvedValue(person);
    fake.link.mockResolvedValue(null);
    expect(await readBookingContext()).toEqual({ account: { kind: "unlinked" } });
    vi.stubEnv("RELAIS_PILOT_ACCOUNT_BOOKING", "1");
    expect(await readBookingContext()).toEqual({
      account: { kind: "account" },
      contact: { clientName: person.name, email: person.email, phone: person.verifiedPhone },
    });
  });

  it("échoue de façon fermée quand le rattachement ne peut être contrôlé", async () => {
    fake.session.mockResolvedValue(person);
    expect(await readBookingContext()).toEqual({ account: { kind: "unavailable" } });
  });
});

describe("choix des chauffeurs côté serveur", () => {
  it("montre seulement son référent réservé sans exposer la clé de sa photo", async () => {
    fake.driver.mockResolvedValue(directDriver);
    const result = await readBookingChoices({ kind: "linked", slug: directDriver.slug });
    expect(result).toEqual([{
      slug: directDriver.slug, company: directDriver.company, city: "Nantes",
      vehicle: "Berline test", category: "berline", seats: 4, minimumCents: 4500, areas: [],
    }]);
    expect(fake.query).not.toHaveBeenCalled();
  });

  it("ne remplace pas un référent indisponible ou différent par le réseau", async () => {
    fake.driver.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...directDriver, slug: "autre" });
    const account = { kind: "linked", slug: directDriver.slug } as const;
    expect(await readBookingChoices(account)).toEqual([]);
    expect(await readBookingChoices(account)).toEqual([]);
    expect(fake.query).not.toHaveBeenCalled();
  });

  it("distingue un annuaire vide d'une panne de lecture", async () => {
    fake.query.mockResolvedValueOnce([]);
    expect(await readBookingChoices({ kind: "guest" })).toEqual([]);
    expect(await readBookingChoices({ kind: "guest" })).toBeNull();
    expect(await readBookingChoices({ kind: "linked", slug: directDriver.slug })).toBeNull();
  });

  it("construit une carte publique à partir des seules données nécessaires de l'annuaire", async () => {
    fake.query.mockResolvedValue([{
      slug: "chauffeur-fixture", company_name: "Transport fictif", city: " Nantes ",
      vehicle_label: "Van test", vehicle_category: "van", seats: 7,
      minimum_cents: "8000", since: "2026-01-01", department: "44", cities: ["nantes"],
      vehicle_photo: "private-fixture-key",
    }]);
    const choices = await readBookingChoices({ kind: "guest" });
    expect(choices).toHaveLength(1);
    expect(choices?.[0]).toEqual({
      slug: "chauffeur-fixture", company: "Transport fictif", city: "Nantes",
      vehicle: "Van test", category: "van", seats: 7, minimumCents: 8000,
      areas: ["Nantes", "44", "Loire-Atlantique"],
    });
  });
});
