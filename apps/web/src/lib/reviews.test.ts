import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
const owner = vi.fn();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a), sqlOwner: () => owner }));
const { getPublicReviews, listMyReviews, reviewLink, setShowReviews, summarize } = await import("./reviews");

const D = "11111111-1111-1111-1111-111111111111";
beforeEach(() => { db.reset(); owner.mockReset(); });

describe("summarize", () => {
  it("moyenne à une décimale et nombre d'avis ; aucun avis : null", () => {
    expect(summarize([{ rating: 5 }, { rating: 4 }, { rating: 4 }])).toEqual({ average: 4.3, count: 3 });
    expect(summarize([])).toBeNull();
  });
});

describe("listMyReviews", () => {
  it("avis reçus (le chauffeur a roulé), du plus récent au plus ancien, masqués signalés", async () => {
    db.replies.push([[
      { id: "r1", rating: 5, comment: "Top", display_name: "Mme D.", created_at: "2026-12-10T10:00:00Z", reference: "RV-1", hidden_at: null, hidden_reason: null },
      { id: "r2", rating: 1, comment: "Injure", display_name: null, created_at: "2026-12-09T10:00:00Z", reference: "RV-2", hidden_at: "2026-12-11T10:00:00Z", hidden_reason: "Propos injurieux" },
    ], [{ show_reviews: true }]]);
    const r = await listMyReviews(D);
    expect(r.show).toBe(true);
    expect(r.reviews[1]).toEqual({ id: "r2", rating: 1, comment: "Injure", name: null, createdAt: new Date("2026-12-09T10:00:00Z"), reference: "RV-2", hidden: "Propos injurieux" });
    expect(r.summary).toEqual({ average: 5, count: 1 });
    expect(db.calls[0]!.queries[0]!.text).toContain("r.driver_id =");
  });
});

describe("setShowReviews", () => {
  it("publie ou retire les avis de la page du chauffeur", async () => {
    await setShowReviews(D, true);
    expect(db.calls[0]!.queries[0]!.values).toEqual([true, D]);
  });
});

describe("getPublicReviews", () => {
  it("avis publiés et résumé ; lien de chauffeur invalide : vide sans requête", async () => {
    owner.mockResolvedValueOnce([{ rating: 4, comment: "Bien", display_name: null, created_at: "2026-12-10T10:00:00Z" }]);
    await expect(getPublicReviews("xcell-cars")).resolves.toEqual({
      reviews: [{ rating: 4, comment: "Bien", name: null, createdAt: new Date("2026-12-10T10:00:00Z") }],
      summary: { average: 4, count: 1 },
    });
    await expect(getPublicReviews("../x")).resolves.toEqual({ reviews: [], summary: null });
    expect(owner).toHaveBeenCalledTimes(1);
  });
});

describe("reviewLink", () => {
  it("fiche Google du chauffeur en priorité", () =>
    expect(reviewLink({ gbpUrl: "https://g.page/r/xcell", trackingUrl: "https://relais/suivi/t", fromPlatform: false })).toBe("https://g.page/r/xcell"));
  it("sans fiche Google : l'avis vérifié depuis le lien de suivi", () =>
    expect(reviewLink({ gbpUrl: null, trackingUrl: "https://relais/suivi/t", fromPlatform: false })).toBe("https://relais/suivi/t"));
  it("course de plateforme : pas de demande d'avis (passager de la plateforme)", () =>
    expect(reviewLink({ gbpUrl: "https://g.page/r/xcell", trackingUrl: null, fromPlatform: true })).toBeNull());
  it("rien à proposer", () => expect(reviewLink({ gbpUrl: null, trackingUrl: null, fromPlatform: false })).toBeNull());
});
