import * as React from "react";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {readFileSync} from "node:fs";
import {Stepper} from "./stepper";
import {BookingReferenceSearch} from "./booking-reference-search";
import {PassengerNavigation} from "./passenger-navigation";
import {DriverStatusControls} from "../app/admin/chauffeurs/status-controls";

vi.mock("next/navigation",()=>({usePathname:()=>"/passager/courses"}));
vi.mock("next/link",()=>({default:({children,href,...rest}:{children:React.ReactNode;href:string})=>createElement("a",{href,...rest},children)}));
beforeEach(()=>vi.stubGlobal("React",React));
afterEach(()=>vi.unstubAllGlobals());

describe("parcours accessibles",()=>{
  it("désactive les bornes du compteur et nomme la valeur annoncée",()=>{
    const lower=renderToStaticMarkup(createElement(Stepper,{label:"Passagers",value:1,min:1,max:4,onChange:()=>{}}));
    const upper=renderToStaticMarkup(createElement(Stepper,{label:"Bagages",value:4,min:0,max:4,onChange:()=>{}}));
    expect(lower).toContain('role="group"');
    expect(lower).toContain('aria-label="Passagers"');
    expect(lower).toMatch(/<button[^>]*aria-label="Moins de passagers"[^>]*disabled=""/);
    expect(upper).toMatch(/<button[^>]*aria-label="Plus de bagages"[^>]*disabled=""/);
    expect(lower).toContain("Passagers : ");
  });
  it("relie le message d'erreur à son champ sans répéter les identifiants",()=>{
    const h=renderToStaticMarkup(createElement(React.Fragment,null,
      createElement(BookingReferenceSearch,{action:"/admin/courses",error:"Référence non trouvée"}),
      createElement(BookingReferenceSearch,{action:"/espace/courses",error:"Réessayez"})));
    const ids=[...h.matchAll(/aria-describedby="([^"]+)"/g)].map(m=>m[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    for(const id of ids)expect(h).toContain('id="'+id+'"');
    expect(h).toContain('type="search"');
    expect(h).toContain('role="alert"');
  });
  it("donne un accès à l'espace passager aussi sur ordinateur",()=>{
    const h=renderToStaticMarkup(createElement(PassengerNavigation));
    expect(h).toContain('aria-label="Navigation passager, ordinateur"');
    expect(h).toContain('aria-label="Navigation passager, téléphone"');
    expect(h.match(/aria-current="page"/g)).toHaveLength(2);
  });
  it("préserve le dégagement de la barre fixe et le raccourci de contenu",()=>{
    const chrome=readFileSync(new URL("./site-chrome.tsx",import.meta.url),"utf8");
    const layout=readFileSync(new URL("../app/layout.tsx",import.meta.url),"utf8");
    expect(chrome).toContain("lg:pb-6");
    expect(layout).toContain("<SkipToMain");
  });
});

describe("fiabilité des interactions métier",()=>{
  const chauffeur=readFileSync(new URL("../app/espace/courses/nouvelle/new-ride-form.tsx",import.meta.url),"utf8");
  const admin=readFileSync(new URL("../app/admin/chauffeurs/page.tsx",import.meta.url),"utf8");
  const portal=readFileSync(new URL("../app/reserver/portal.tsx",import.meta.url),"utf8");
  it("lie le prix affiché à la demande actuelle et permet de relancer un calcul en erreur",()=>{
    expect(chauffeur).toContain("estimateResult?.key === estimateKey");
    expect(chauffeur).toContain("Réessayer le calcul");
    expect(chauffeur).toContain("Impossible de calculer le prix");
  });
  it("emploie les mêmes compteurs nommés et bornés pour les options chauffeur",()=>{
    expect(chauffeur).toContain('label={OPTION_LABELS[k]} value={options[k] ?? 0} min={0} max={4}');
    expect(chauffeur).not.toContain('aria-label={`Retirer : ${OPTION_LABELS[k]}`}');
  });
  it("exige un choix et une confirmation explicite avant le changement de statut",()=>{
    expect(admin).toContain("<DriverStatusControls");
    expect(admin).not.toContain('name="status"');
  });
  it("distingue la comparaison partielle des autres chauffeurs",()=>{
    expect(portal).toContain("Prix calculés pour");
    expect(portal).toContain("Tarif à calculer après sélection");
  });
});

it("ne soumet pas une décision administrative tant qu’aucune option n’est choisie",()=>{
  const html=renderToStaticMarkup(createElement(DriverStatusControls,{company:"Société test",options:[{status:"suspended",label:"Suspendre"},{status:"verified",label:"Valider"}]}));
  expect(html).toMatch(/<button[^>]*type="button"[^>]*aria-label="Suspendre : Société test"/);
  const submit=[...html.matchAll(/<button\b[^>]*>/g)].map(m=>m[0]).find(tag=>tag.includes('type="submit"')&&tag.includes('name="status"'));
  expect(submit).toBeDefined();
  expect(submit).toContain('disabled=""');
  expect(html).toContain("Aucune modification");
});
