import { describe, expect, it } from "vitest";
import { PROSPECT_KINDS, PROSPECT_STATUSES, phoneScript, prospectMessage, type ProspectKind } from "./prospecting";

const ctx = { company: "XCELL CARS", city: "Nantes", pageUrl: "https://relais-vtc.fr/xcell-cars", contactName: "Mme Martin" };

describe("listes", () => {
  it("mêmes valeurs que la base", () => {
    expect(PROSPECT_KINDS.map((k) => k.id)).toEqual(["hotel", "conciergerie", "entreprise", "agence", "restaurant", "autre"]);
    expect(PROSPECT_STATUSES.map((s) => s.id)).toEqual(["a_contacter", "contacte", "interesse", "partenaire", "refus"]);
  });
});

describe("prospectMessage", () => {
  it("premier contact : vouvoiement, société, ville, lien, sans repère oublié", () => {
    const m = prospectMessage("first", "hotel", ctx);
    expect(m.subject).toBe("Chauffeur privé à Nantes pour vos clients – XCELL CARS");
    expect(m.body.startsWith("Bonjour Mme Martin,")).toBe(true);
    expect(m.body).toContain("XCELL CARS");
    expect(m.body).toContain("https://relais-vtc.fr/xcell-cars");
    expect(m.body).toMatch(/vous/);
    expect(m.body).not.toMatch(/[{}]|\btu\b|\bton\b/);
  });
  it("sans nom de contact : « Bonjour, »", () => {
    expect(prospectMessage("first", "entreprise", { ...ctx, contactName: null }).body.startsWith("Bonjour,")).toBe(true);
  });
  it("chaque type d'établissement a son propre premier message", () => {
    const bodies = PROSPECT_KINDS.map((k) => prospectMessage("first", k.id as ProspectKind, ctx).body);
    expect(new Set(bodies).size).toBe(PROSPECT_KINDS.length);
  });
  it("relances : courtes, rappellent le premier message, la dernière le dit", () => {
    const r1 = prospectMessage("followup1", "hotel", ctx);
    const r2 = prospectMessage("followup2", "hotel", ctx);
    expect(r1.subject).toBe("Re : Chauffeur privé à Nantes pour vos clients – XCELL CARS");
    expect(r1.body.length).toBeLessThan(prospectMessage("first", "hotel", ctx).body.length);
    expect(r2.body).toContain("dernier message");
    expect(r2.body).toContain("https://relais-vtc.fr/xcell-cars");
  });
  it("sans ville", () => {
    expect(prospectMessage("first", "agence", { ...ctx, city: null }).subject).toBe("Chauffeur privé pour vos clients – XCELL CARS");
  });
});

describe("phoneScript", () => {
  it("étapes du script, adaptées au type, avec la société", () => {
    const s = phoneScript("conciergerie", ctx);
    expect(s.length).toBeGreaterThanOrEqual(4);
    expect(s[0]).toContain("XCELL CARS");
    expect(s.join(" ")).toContain("conciergerie");
    expect(s.join(" ")).not.toMatch(/[{}]/);
  });
});
