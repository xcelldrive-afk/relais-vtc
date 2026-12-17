import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { getTemplates, resetTemplate, saveTemplate, TemplateInputError } = await import("./messages");

const D = "11111111-1111-1111-1111-111111111111";
beforeEach(() => db.reset());

describe("getTemplates", () => {
  it("messages personnalisés rangés par langue", async () => {
    db.replies.push([[{ lang: "fr", step: "confirm", body: "C'est noté {salutation}." }, { lang: "en", step: "done", body: "Thanks!" }]]);
    await expect(getTemplates(D)).resolves.toEqual({ fr: { confirm: "C'est noté {salutation}." }, en: { done: "Thanks!" } });
  });
});

describe("saveTemplate", () => {
  it("enregistre le texte nettoyé (création ou remplacement)", async () => {
    await saveTemplate(D, "fr", "confirm", "  C'est noté {salutation}.  ");
    const q = db.calls[0]!.queries[0]!;
    expect(q.text).toContain("ON CONFLICT (driver_id, lang, step)");
    expect(q.values).toEqual([D, "fr", "confirm", "C'est noté {salutation}."]);
  });

  it.each([
    ["Bonjour {prenom}", "unknown", "{prenom}"],
    ["   ", "empty", undefined],
    ["x".repeat(601), "too_long", undefined],
  ])("refus %j", async (body, reason, detail) => {
    await expect(saveTemplate(D, "fr", "confirm", body)).rejects.toMatchObject({ reason, detail });
    expect(db.calls).toHaveLength(0);
  });

  it("langue ou étape inconnue : refus", async () => {
    await expect(saveTemplate(D, "de", "confirm", "x")).rejects.toBeInstanceOf(TemplateInputError);
    await expect(saveTemplate(D, "fr", "autre", "x")).rejects.toBeInstanceOf(TemplateInputError);
  });
});

describe("resetTemplate", () => {
  it("revient au texte par défaut (supprime le message personnalisé)", async () => {
    await resetTemplate(D, "en", "done");
    expect(db.calls[0]!.queries[0]!.text).toContain("DELETE FROM app.message_templates");
    expect(db.calls[0]!.queries[0]!.values).toEqual(["en", "done"]);
  });
});
