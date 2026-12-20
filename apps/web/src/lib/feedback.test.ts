import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));

const { FeedbackError, handleFeedback, listAllFeedback, listMyFeedback, sendFeedback } = await import("./feedback");

const U = "11111111-1111-1111-1111-111111111111";
const F = "22222222-2222-2222-2222-222222222222";
beforeEach(() => db.reset());

describe("sendFeedback", () => {
  it("enregistre le retour avec la page (chemin du site seulement)", async () => {
    db.replies.push([[{ id: F }]]);
    await sendFeedback(U, { kind: "bug", page: "/espace/courses?vue=passees", message: "  Le bouton ne répond pas  " });
    expect(db.calls[0]!.queries[0]!.values).toEqual([U, "bug", "/espace/courses?vue=passees", "Le bouton ne répond pas"]);
  });
  it("page étrangère ou trop longue : ignorée ; type inconnu : bogue", async () => {
    db.replies.push([[{ id: F }]]);
    await sendFeedback(U, { kind: "autre", page: "https://ailleurs.fr/x", message: "Une idée pour plus tard" });
    expect(db.calls[0]!.queries[0]!.values).toEqual([U, "bug", null, "Une idée pour plus tard"]);
  });
  it("message trop court ou trop long refusé sans requête", async () => {
    await expect(sendFeedback(U, { kind: "bug", message: "ok" })).rejects.toBeInstanceOf(FeedbackError);
    await expect(sendFeedback(U, { kind: "bug", message: "x".repeat(2001) })).rejects.toMatchObject({ field: "message" });
    expect(db.calls).toHaveLength(0);
  });
});

describe("listes", () => {
  const row = { id: F, kind: "idee", page: "/espace", message: "Ajouter X", status: "nouveau", answer: null, created_at: "2026-12-20T10:00:00Z", handled_at: null };
  it("mes retours", async () => {
    db.replies.push([[row]]);
    const [f] = await listMyFeedback(U);
    expect(f).toMatchObject({ id: F, kind: "idee", status: "nouveau", answer: null });
    expect(db.calls[0]!.queries[0]!.values).toContain(U);
  });
  it("tous les retours, nouveaux d'abord, avec l'auteur", async () => {
    db.replies.push([[{ ...row, author: "Société B" }]]);
    const [f] = await listAllFeedback(U);
    expect(f).toMatchObject({ author: "Société B" });
    expect(db.calls[0]!.queries[0]!.text).toContain("app.admin_list_feedback()");
  });
});

describe("handleFeedback", () => {
  it("traite avec la réponse", async () => {
    db.replies.push([[]]);
    await handleFeedback(U, F, "Corrigé");
    expect(db.calls[0]!.queries[0]!.values).toEqual([F, "Corrigé"]);
  });
  it("réponse trop longue ou identifiant invalide refusés", async () => {
    await expect(handleFeedback(U, F, "x".repeat(501))).rejects.toMatchObject({ field: "answer" });
    await expect(handleFeedback(U, "x", "")).rejects.toMatchObject({ field: "not_found" });
  });
});
