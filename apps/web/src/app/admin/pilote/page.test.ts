import * as React from "react";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const guard = vi.fn();
const report = vi.fn();
const launch=vi.fn();
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); } }));
vi.mock("next/link", () => ({ default: ({ children, href }: { children: ReactNode; href: string }) => createElement("a", { href }, children) }));
vi.mock("./storage-form",()=>({StorageProbeForm:()=>createElement("p",null,"Tester le coffre privé")}));
vi.mock("@/lib/admin-guard", () => ({ adminIdOrNotFound: () => guard() }));
vi.mock("@/lib/admin-pilot-readiness", async (orig) => ({ ...(await orig<typeof import("@/lib/admin-pilot-readiness")>()), getAdminPilotReadiness: (id: string) => report(id) }));
vi.mock("@/lib/admin-launch-readiness",()=>({getAdminLaunchReadiness:(id:string)=>launch(id),LAUNCH_STATES:{present:"Présent (schéma)",configured:"Réglages présents",missing:"Manquant",disabled:"Désactivé",unknown:"Non vérifié",blocked:"Bloqué"}}));
const { default: Page } = await import("./page");
const technical = { public_profile: true, availability: true, booking_request: true, replay: true, once: true, attempts: true, tracking: true };
const counts = { pending: 0, suspended: 0, missing_tariff: 0, unavailable: 0, ready: 1 };
const row = { id: "d", company: "Fiche fictive", slug: "recette", state: "ready", canTry: true };
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("RELAIS_PILOT", "1"); vi.stubGlobal("React", React); guard.mockResolvedValue("admin"); launch.mockResolvedValue(null); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("écran de préparation du pilote", () => {
  it("affiche un état de lancement distinct de la présence du schéma et ne prétend pas avoir testé les services",async()=>{
    report.mockResolvedValue({checks:technical,technicalReady:true,items:[row],counts,truncated:false});
    const html=renderToStaticMarkup(await Page());
    expect(html).toContain("Préparation au lancement");
    expect(html).toContain("Essais réels non vérifiés");
    expect(html).toContain("Aucun paiement réel");
    expect(html).toContain("Publication mobile");
    expect(html).not.toContain("Application prête pour la production");
  });
  it("ne confond pas objet présent, intégration configurée et test terrain",async()=>{
    report.mockResolvedValue({checks:technical,technicalReady:true,items:[row],counts,truncated:false});
    launch.mockResolvedValue({isolation:{key:"isolation",label:"Isolation du pilote",state:"present",detail:"Base isolée"},schema:[{key:"network",label:"Répertoire administratif",state:"missing",detail:"Présence seulement"}],settings:[{key:"routes",label:"Google Maps / Routes",state:"configured",detail:"Aucune requête au fournisseur"}]});
    const html=renderToStaticMarkup(await Page());expect(html).toContain("Répertoire administratif");expect(html).toContain("Manquant");expect(html).toContain("Réglages présents");expect(html).toContain("Essais réels non vérifiés");
  });
  it("propose la recette uniquement quand le diagnostic du coffre isolé est configuré",async()=>{
    report.mockResolvedValue(null);
    const storage={key:"storage",label:"Stockage privé",state:"configured",detail:"Réglages"};
    launch.mockResolvedValue({isolation:{key:"isolation",label:"Isolation",state:"present",detail:"Base isolée"},schema:[],settings:[storage]});
    expect(renderToStaticMarkup(await Page())).toContain("Tester le coffre privé");
    launch.mockResolvedValue({isolation:{key:"isolation",label:"Isolation",state:"blocked",detail:"Base isolée"},schema:[],settings:[storage]});
    expect(renderToStaticMarkup(await Page())).not.toContain("Tester le coffre privé");
  });
  it("hors pilote : introuvable sans lire le compte ou la base", async () => {
    vi.stubEnv("RELAIS_PILOT", "0"); vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
    await expect(Page()).rejects.toThrow("NOT_FOUND");
    expect(guard).not.toHaveBeenCalled(); expect(report).not.toHaveBeenCalled(); expect(launch).not.toHaveBeenCalled();
  });
  it("hors administration : pas de lecture du diagnostic", async () => {
    guard.mockRejectedValue(new Error("NOT_FOUND"));
    await expect(Page()).rejects.toThrow("NOT_FOUND");
    expect(report).not.toHaveBeenCalled(); expect(launch).not.toHaveBeenCalled();
  });
  it("en cas de problème anti-doublon, affiche le blocage et ne propose pas le lien", async () => {
    report.mockResolvedValue({ checks: { ...technical, replay: false }, technicalReady: false, items: [{ ...row, canTry: false }], counts, truncated: false });
    const html = renderToStaticMarkup(await Page());
    expect(html).toContain("Blocage avant le test"); expect(html).toContain("migration 0033");
    expect(html).not.toContain('href="/recette?');
  });
  it("le lien de test est relatif et ne prétend pas confirmer le parcours complet", async () => {
    report.mockResolvedValue({ checks: technical, technicalReady: true, items: [row], counts, truncated: false });
    const html = renderToStaticMarkup(await Page());
    expect(html).toContain('href="/recette?vers=aeroport-nantes-atlantique"');
    expect(html).toContain("ne remplace pas un trajet d’essai complet");
  });
});
