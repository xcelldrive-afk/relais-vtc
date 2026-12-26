import { describe, expect, it } from "vitest";
import { documentLayout, pdfSafe, type DocumentPdfData } from "./layout";

const invoice: DocumentPdfData = {
  kind: "facture", title: "Facture de transport", number: "FA-2026-00001", issuedAt: new Date("2026-12-19T23:40:00Z"),
  amountCents: 7000, vatBp: 1000, testMode: true, recipient: "Client & Fils",
  seller: { name: "Société A", address: "1 rue de Test, 44000 Nantes", siret: "12345678900011", vatRegime: "assujetti", vatNumber: "FR12345678901", vtcRegistry: "EVTC044000001" },
  booking: { reference: "RV-2612-000013", bookedAt: new Date("2026-12-16T20:47:00Z"), pickupAddress: "Gare de Nantes", dropoffAddress: "Aéroport Nantes Atlantique", pickupAt: new Date("2026-12-19T22:00:00Z"), passengers: 2 },
  vehicle: { label: "Toyota Corolla", plate: "BB-456-BB" },
};

const text = (d: DocumentPdfData) => documentLayout(d).flatMap((s) => [s.heading ?? "", ...s.lines]).join("\n");

describe("documentLayout", () => {
  it("facture d'un assujetti : HT, TVA 10 %, TTC, mentions du vendeur", () => {
    const t = text(invoice);
    expect(t).toContain("Facture de transport n° FA-2026-00001");
    expect(t).toContain("MODE TEST — sans valeur comptable");
    expect(t).toContain("SIRET : 12345678900011");
    expect(t).toContain("N° de TVA : FR12345678901");
    expect(t).toMatch(/Total HT : 63,64\s€/);
    expect(t).toMatch(/TVA 10 % : 6,36\s€/);
    expect(t).toMatch(/Total TTC : 70,00\s€/);
    expect(t).toContain("Transport de personnes : Gare de Nantes -> Aéroport Nantes Atlantique");
  });

  it("client absent : la désignation le dit, y compris en sous-traitance", () => {
    expect(text({ ...invoice, title: "Facture client absent (75 % du prix prévu)", amountCents: 5250 })).toContain("Transport de personnes, client absent au rendez-vous : Gare de Nantes");
    expect(text({ ...invoice, title: "Facture de sous-traitance, client absent (75 % du prix prévu)", amountCents: 4117 })).toContain("Sous-traitance de transport de personnes, client absent au rendez-vous");
    expect(text(invoice)).not.toContain("absent");
  });

  it("attente facturée : la désignation le dit, y compris en sous-traitance", () => {
    expect(text({ ...invoice, title: "Facture de transport, attente de 20,00 € comprise", amountCents: 9000 })).toContain("Transport de personnes, attente comprise : Gare de Nantes");
    expect(text({ ...invoice, title: "Facture de sous-traitance, attente comprise", amountCents: 7072 })).toContain("Sous-traitance de transport de personnes, attente comprise");
    expect(text(invoice)).not.toContain("attente");
  });

  it("franchise : mention de l'article 293 B, pas de TVA", () => {
    const t = text({ ...invoice, vatBp: 0, seller: { ...invoice.seller, vatRegime: "franchise", vatNumber: null } });
    expect(t).toContain("TVA non applicable, art. 293 B du CGI");
    expect(t).not.toContain("TVA 10 %");
  });

  it("informations manquantes : « à compléter », jamais inventées", () => {
    const t = text({ ...invoice, vatBp: null, seller: { name: "Société A", address: null, siret: null, vatRegime: null, vatNumber: null, vtcRegistry: null } });
    expect(t).toContain("Adresse : à compléter");
    expect(t).toContain("SIRET : à compléter");
    expect(t).toContain("Régime de TVA : à compléter");
  });

  it("sous-traitance : mentions de paiement entre professionnels", () => {
    const t = text({ ...invoice, title: "Facture de sous-traitance", recipient: "Société A" });
    expect(t).toContain("Sous-traitance de transport de personnes");
    expect(t).toContain("indemnité forfaitaire de 40 € pour frais de recouvrement");
  });

  it("bon de réservation : date de réservation, véhicule et immatriculation, registre VTC ; aucun montant", () => {
    const t = text({ ...invoice, kind: "bon_reservation", title: null, number: "BR-2026-00001", amountCents: null, vatBp: null });
    expect(t).toContain("Bon de réservation n° BR-2026-00001");
    expect(t).toContain("Réservation faite le");
    expect(t).toContain("Véhicule : Toyota Corolla, BB-456-BB");
    expect(t).toContain("Registre VTC : EVTC044000001");
    expect(t).not.toContain("Total TTC");
  });

  it("aucun téléphone ni e-mail du client sur le document", () => {
    expect(text(invoice)).not.toMatch(/@|\+33/);
  });
});

describe("pdfSafe", () => {
  it("garde les accents et l'euro, remplace les espaces fines et les flèches", () => {
    expect(pdfSafe("70,00\u202f€ · Nantes → Aéroport")).toBe("70,00 € · Nantes -> Aéroport");
    expect(pdfSafe("Łódź")).toBe("Lódz"); // ó existe dans la police standard, ź non
  });
});
