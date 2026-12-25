import { hubBySlug } from "@relais/shared";
import { describe, expect, it } from "vitest";
import { cityFaq, hubFaq, placeFacts, townsAround } from "./local-content";

const all = (faq: { question: string; answer: string }[]) => faq.map((f) => f.question + " " + f.answer).join(" ").replace(/\s/g, " ");
const airport = hubBySlug("aeroport-nantes-atlantique")!, station = hubBySlug("gare-de-nantes")!;

describe("contenu local", () => {
  it("reprend les règles réelles : attente, absence, délai", () => {
    expect(all(hubFaq(airport))).toContain("60 minutes d'attente sont gratuites, puis 10,00 € par tranche de 15 minutes");
    expect(all(hubFaq(airport))).toContain("vous attend 1 h après l'heure prévue. Ensuite, si vous êtes absent, 75 % du prix");
    expect(all(hubFaq(station))).toContain("15 minutes d'attente sont gratuites");
    expect(all(hubFaq(station))).toContain("vous attend 45 min");
  });
  it("aucun avis, aucune note, aucune promesse invérifiable", () => {
    const text = [all(cityFaq("Nantes")), all(hubFaq(airport)), all(hubFaq(station)), ...[airport, station].flatMap((h) => placeFacts(h.slug).map((f) => f.text))].join(" ");
    expect(text).not.toMatch(/étoile|avis|meilleur|n° ?1|garanti|24 ?h|moins cher/i);
  });
  it("chaque question est unique sur sa page, avec une réponse courte", () => {
    for (const faq of [cityFaq("Nantes"), hubFaq(airport), hubFaq(station)]) {
      expect(new Set(faq.map((f) => f.question)).size).toBe(faq.length);
      for (const f of faq) expect(f.answer.length).toBeLessThan(430);
    }
  });
  it("24 communes pour Nantes, rien d'inventé ailleurs", () => {
    expect(new Set(townsAround("nantes")).size).toBe(24);
    expect(townsAround("lyon")).toEqual([]);
    expect(placeFacts("gare-montparnasse")).toEqual([]);
  });
});
