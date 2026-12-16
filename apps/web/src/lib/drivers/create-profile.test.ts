import { beforeEach, describe, expect, it, vi } from "vitest";

type Query = { text: string; values: unknown[] };
const calls: Query[][] = [];
let replies: Array<unknown[] | Error> = [];
const fakeSql = (strings: TemplateStringsArray, ...values: unknown[]): Query => ({ text: strings.join("?"), values });

vi.mock("@/lib/db", () => ({
  withUser: async (_id: string, build: (sql: typeof fakeSql) => Query[]) => {
    const qs = build(fakeSql);
    calls.push(qs);
    const r = replies.shift();
    if (r instanceof Error) throw r;
    return r;
  },
}));

const { createDriverProfile, ProfileInputError } = await import("./create-profile");

const user = { id: "11111111-1111-1111-1111-111111111111", name: "Mehdi Test", email: "a@b.fr" };
const slugTaken = () => Object.assign(new Error("duplicate key"), { code: "23505", constraint: "drivers_slug_key" });

describe("createDriverProfile", () => {
  beforeEach(() => {
    calls.length = 0;
    replies = [];
  });

  it("crée profil et fiche, renvoie le lien", async () => {
    replies = [[[], [{ slug: "goloire-cab" }]]];
    await expect(createDriverProfile(user, { companyName: "Goloire Cab", city: "Nantes", phone: "06 12 34 56 78" })).resolves.toEqual({
      slug: "goloire-cab",
    });
    const [profile, driver] = calls[0]!;
    expect(profile!.text).toContain("INSERT INTO app.profiles");
    expect(profile!.values).toContain("+33612345678");
    expect(driver!.text).toContain("INSERT INTO app.drivers");
    expect(driver!.values).toContain("goloire-cab");
  });

  it("nom de société déjà pris : suffixe -2", async () => {
    replies = [slugTaken(), [[], [{ slug: "vtc-nantes-2" }]]];
    await expect(createDriverProfile(user, { companyName: "VTC Nantes", city: "Nantes" })).resolves.toEqual({ slug: "vtc-nantes-2" });
    expect(calls[1]![1]!.values).toContain("vtc-nantes-2");
  });

  it("au-delà de 9 doublons : suffixe tiré de l'identifiant", async () => {
    replies = [...Array.from({ length: 9 }, slugTaken), [[], [{ slug: "vtc-nantes-111111" }]]];
    await createDriverProfile(user, { companyName: "VTC Nantes", city: "Nantes" });
    expect(calls.at(-1)![1]!.values).toContain("vtc-nantes-111111");
  });

  it("double envoi : renvoie la fiche existante sans erreur", async () => {
    replies = [[[], []], [[{ slug: "goloire-cab" }]]];
    await expect(createDriverProfile(user, { companyName: "Goloire Cab", city: "Nantes" })).resolves.toEqual({ slug: "goloire-cab" });
    expect(calls[1]![0]!.text).toContain("SELECT slug FROM app.drivers");
  });

  it("téléphone illisible : ProfileInputError sur phone", async () => {
    const err = await createDriverProfile(user, { companyName: "Goloire Cab", city: "Nantes", phone: "12" }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ProfileInputError);
    expect((err as InstanceType<typeof ProfileInputError>).field).toBe("phone");
    expect(calls).toHaveLength(0);
  });

  it("société trop courte : ProfileInputError sur companyName", async () => {
    const err = await createDriverProfile(user, { companyName: "A", city: "Nantes" }).catch((e: unknown) => e);
    expect((err as InstanceType<typeof ProfileInputError>).field).toBe("companyName");
  });

  it("ne fixe jamais le statut ni la formule", async () => {
    replies = [[[], [{ slug: "goloire-cab" }]]];
    await createDriverProfile(user, { companyName: "Goloire Cab", city: "Nantes" });
    for (const q of calls.flat()) expect(q.text).not.toMatch(/\bstatus\b|\bplan\b/);
  });

  it("une autre erreur de base remonte telle quelle", async () => {
    replies = [Object.assign(new Error("boom"), { code: "42501" })];
    await expect(createDriverProfile(user, { companyName: "Goloire Cab", city: "Nantes" })).rejects.toThrow("boom");
  });
});
