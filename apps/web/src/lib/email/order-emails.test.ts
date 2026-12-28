import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ sqlOwner: () => vi.fn() }));
const { composeOrderEmail } = await import("./order-emails");
const row = { id: 1, to_email: "a@example.test", to_name: null, company: "Exemple <b>VTC</b>", reference: "R-1", order_id: "ord-1", tracking_token: "tok", pickup_at: "2027-01-14T11:00:00Z", pickup_address: "1 rue du Client, Nantes", dropoff_address: "Angers", total_cents: "19000" };
const mail = (kind: Parameters<typeof composeOrderEmail>[0]["kind"]) => JSON.stringify(composeOrderEmail({ ...row, kind }, "https://site.example"));

describe("e-mails des courses XCELL", () => {
  it("client : confirmation, trajet et lien de suivi", () => {
    const m = mail("order_confirmed");
    expect(m).toContain("Votre course est confirmée"); expect(m).toContain("1 rue du Client"); expect(m).toContain("https://site.example/suivi/tok");
  });
  it("chauffeur et XCELL : jamais l'adresse ni le lien du client dans l'e-mail", () => {
    for (const [kind, link] of [["order_offer", "/espace/propositions/xcell/ord-1"], ["order_alert", "/admin/courses/ord-1"]] as const) {
      const m = mail(kind);
      expect(m).toContain(link); expect(m).not.toContain("rue du Client"); expect(m).not.toContain("/suivi/");
    }
  });
  it("course annulée : aucun prix à payer ; un nom de société ne peut pas injecter de balise", () => {
    expect(mail("order_cancelled")).toContain("rien à payer");
    expect(mail("order_cancelled")).not.toContain("190");
    expect(composeOrderEmail({ ...row, kind: "order_external" }, "https://site.example").html).not.toContain("<b>VTC</b>");
  });
});
