import { beforeEach, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb(), rows = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a), sqlOwner: () => (...a: unknown[]) => rows(...a) }));
const { decideIntro, hasContact, publicIntro, submitIntro } = await import("./intro");
const me = "11111111-1111-4111-8111-111111111111", good = "Chauffeur fictif depuis 2015, je connais bien la région nantaise.";
beforeEach(() => { db.reset(); rows.mockReset(); });

it("coordonnées repérées, dates et nombres courants acceptés", () => {
  for (const t of ["06 12 34 56 78", "06.12.34.56.78", "+33 6 12 34 56 78", "moi@exemple.test", "www.exemple", "monsite.fr", "HTTPS://x"]) expect(hasContact(t), t).toBe(true);
  for (const t of [good, "Van de 8 places, 12 ans d'expérience", "Ouvert 24 h sur 24"]) expect(hasContact(t), t).toBe(false);
});
it("texte mis au propre puis envoyé ; vide : retiré", async () => {
  db.replies.push([[], [{ draft: good, reason: null, published: null }]], [[], []], [[], [{ draft: null, reason: null, published: good }]]);
  expect(await submitIntro(me, `  ${good.replace(/ /g, "\n ")} `)).toBe("sent");
  expect(db.calls[0]).toMatchObject({ userId: me });
  expect(db.calls[0]!.queries[0]!.values).toEqual([good]);
  expect(await submitIntro(me, "  ")).toBe("removed");
  expect(await submitIntro(me, good)).toBe("unchanged");
});
it("refus avant la base : longueur, coordonnées, motif, identifiant", async () => {
  await expect(submitIntro(me, "court")).rejects.toMatchObject({ reason: "length" });
  await expect(submitIntro(me, "x".repeat(501))).rejects.toMatchObject({ reason: "length" });
  await expect(submitIntro(me, `${good} 0612345678`)).rejects.toMatchObject({ reason: "contact" });
  await expect(decideIntro(me, me, good, " ")).rejects.toMatchObject({ reason: "reason" });
  await expect(decideIntro(me, "x", good, null)).rejects.toMatchObject({ reason: "changed" });
  expect(db.calls).toHaveLength(0);
});
it("page publique : base en panne, pas de présentation", async () => {
  rows.mockRejectedValueOnce(new Error("panne")).mockResolvedValueOnce([{ t: good }]);
  expect(await publicIntro("a")).toBeNull();
  expect(await publicIntro("a")).toBe(good);
});
