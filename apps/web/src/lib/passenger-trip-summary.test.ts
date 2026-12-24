import {describe,expect,it} from "vitest";
import {tripSummarySections,buildTripSummaryPdf} from "./passenger-trip-summary";
import {PDFDocument} from "pdf-lib";

const trip={reference:"RV-2612-000042",pickupAt:new Date("2026-12-24T11:00:00Z"),pickup:"Gare fictive",dropoff:"Aéroport fictif",company:"Référent fictif"};
describe("récapitulatif de trajet",()=>{
  it("indique la date prévue à Paris et le caractère informatif",()=>{
    const text=tripSummarySections(trip).flatMap(s=>[s.heading??"",...s.lines]).join("\n");
    expect(text).toContain("24/12/2026");
    expect(text).toContain("12:00");
    expect(text).toContain("Déclarée terminée");
    expect(text).toContain("sans valeur comptable");
    expect(text).toContain("ni facture ni preuve de paiement");
    expect(text).toContain("Chauffeur référent");
    expect(text).not.toContain("TTC");
  });
  it("génère un vrai PDF lisible même avec des adresses longues et des caractères non latins",async()=>{
    const bytes=await buildTripSummaryPdf({...trip,pickup:"Éléonore Łódź 🚕 "+("Adresse fictive ".repeat(20))},new Date("2026-12-24T13:00:00Z"));
    const pdf=await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThan(0);
    expect(pdf.getTitle()).toBe("Récapitulatif de trajet - RV-2612-000042");
    expect(Buffer.from(bytes).toString("latin1")).not.toContain("factur-x.xml");
  });
});
