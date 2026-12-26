import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
import { PassengerHome } from "./passenger-home";
vi.mock("next/link",()=>({default:({children,href}:{children:React.ReactNode;href:string})=>createElement("a",{href},children)}));
beforeEach(()=>vi.stubGlobal("React",React));
afterEach(()=>vi.unstubAllGlobals());
describe("accueil passager",()=>{
  it("donne accès aux trois destinations, au chauffeur habituel et aux réservations",()=>{
    const html=renderToStaticMarkup(createElement(PassengerHome));
    expect(html).toContain("Où allez-vous ?");
    expect(html).toContain('href="/reserver"');
    expect(html).toContain('href="/reserver?vers=aeroport-nantes-atlantique"');
    expect(html).toContain('href="/reserver?vers=gare-de-nantes"');
    expect(html).toContain('href="/chauffeurs"');
    expect(html).toContain('href="/passager"');
    expect(html).toContain('href="/passager/courses"');
    expect(html).toContain("Votre demande doit être confirmée");
    expect(html).not.toContain("chauffeurs disponibles maintenant");
  });
});
