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
 expect((html.match(/Chercher près de moi/g)??[])).toHaveLength(1);
 expect(html).toContain("arrondie à environ 100 m");
 expect(html).toContain("Google");
 expect(html).toContain("IGN");
 expect(html).toContain("c’est toujours vous qui choisissez l’adresse");
});
it("un champ indépendant propose toujours une proximité volontaire",()=>{
 const html=renderToStaticMarkup(createElement(AddressField,{label:"Départ",value:null,onSelect:()=>{}}));
 expect(html).toContain("Chercher près de moi");expect(html).toContain("arrondie à environ 100 m");
});

it("explique la sélection d’adresse au clavier même avant la recherche",()=>{
 const html=renderToStaticMarkup(createElement(AddressField,{label:"Départ",value:null,onSelect:()=>{},initialText:"Gare de Nantes",deferInitialSearch:true,sharedOrigin:null}));
 expect(html).toContain("Sélectionnez une adresse dans les suggestions.");
 expect(html).toMatch(/aria-describedby="[^"]+-hint [^"]+-status"/);
 expect(html).toContain('aria-expanded="false"');
 expect(html).not.toContain('aria-activedescendant=');
 expect(html).not.toContain('aria-controls=');
});
it("distingue une adresse sélectionnée d’un simple texte saisi",()=>{
 const html=renderToStaticMarkup(createElement(AddressField,{label:"Départ",value:{label:"Gare de Nantes",lat:47.21,lon:-1.54,kind:"poi"},onSelect:()=>{},sharedOrigin:null}));
 expect(html).toContain("Adresse sélectionnée.");
 expect(html).not.toContain("Sélectionnez une adresse dans les suggestions.");
});
