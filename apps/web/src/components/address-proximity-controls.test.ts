import * as React from "react";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,it,expect,vi} from "vitest";
import {RouteAddressFields} from "./reservation-journey";
import {AddressField} from "./address-field";
beforeEach(()=>vi.stubGlobal("React",React));
afterEach(()=>vi.unstubAllGlobals());
it("une seule demande de proximité pour départ et arrivée, avec information explicite",()=>{
 const html=renderToStaticMarkup(createElement(RouteAddressFields,{from:null,to:null,onFrom:()=>{},onTo:()=>{},onSwap:()=>{},revision:0,disabled:false}));
 expect((html.match(/Privilégier les adresses proches de moi/g)??[])).toHaveLength(1);
 expect(html).toContain("Position approximative");
 expect(html).toContain("Google");
 expect(html).toContain("IGN");
 expect(html).toContain("aucune adresse n’est sélectionnée automatiquement");
});
it("un champ indépendant propose toujours une proximité volontaire",()=>{
 const html=renderToStaticMarkup(createElement(AddressField,{label:"Départ",value:null,onSelect:()=>{}}));
 expect(html).toContain("Privilégier les adresses proches de moi");expect(html).toContain("Position approximative");
});
