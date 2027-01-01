import * as React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {SeriesVerificationNotice} from "./series-verification-notice";
vi.mock("next/link",()=>({default:({children,href}:{children:React.ReactNode;href:string})=>React.createElement("a",{href},children)}));
beforeEach(()=>vi.stubGlobal("React",React));afterEach(()=>vi.unstubAllGlobals());
it("propose le reçu vérifié de la même série, sans nouvelle réservation",()=>{
 const id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
 const html=renderToStaticMarkup(React.createElement(SeriesVerificationNotice,{id}));
 expect(html).toContain("/passager/courses?serie="+id);
 expect(html).toContain("Réessayez le même envoi");
 expect(html).toContain("ne crée aucune course");
 expect(html).not.toContain("<form");
});
