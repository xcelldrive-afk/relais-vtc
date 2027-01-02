import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach,beforeEach,expect,it,vi } from "vitest";
import { PlatformSourceHintCard } from "./source-hint-card";
beforeEach(()=>vi.stubGlobal("React",React));afterEach(()=>vi.unstubAllGlobals());
it("suggestion : bouton manuel type button, aucun callback à l'affichage",()=>{
 const choose=vi.fn();
 const html=renderToStaticMarkup(React.createElement(PlatformSourceHintCard,{hint:{kind:"suggested",platform:"city_airport_taxis"},currentPlatform:"",onChoose:choose}));
 expect(html).toContain("City Airport Taxis (WEBY)");expect(html).toContain('type="button"');
 expect(html).toContain("pas une identification vérifiée");expect(choose).not.toHaveBeenCalled();
});
it("une sélection déjà faite n'est jamais remplacée",()=>{
 const choose=vi.fn(),html=renderToStaticMarkup(React.createElement(PlatformSourceHintCard,{hint:{kind:"suggested",platform:"airports_taxi_transfers"},currentPlatform:"city_airport_taxis",onChoose:choose}));
 expect(html).toContain("Ta sélection reste inchangée");
 expect(html).not.toContain("<button");expect(choose).not.toHaveBeenCalled();
});
it("ambiguité ou absence : aucun choix automatique",()=>{
 const choose=vi.fn();
 const ambiguous=renderToStaticMarkup(React.createElement(PlatformSourceHintCard,{hint:{kind:"ambiguous"},currentPlatform:"",onChoose:choose}));
 expect(ambiguous).toContain("Source ambiguë");expect(ambiguous).not.toContain("<button");
 const none=renderToStaticMarkup(React.createElement(PlatformSourceHintCard,{hint:{kind:"none"},currentPlatform:"",onChoose:choose}));
 expect(none).toBe("");expect(choose).not.toHaveBeenCalled();
});
