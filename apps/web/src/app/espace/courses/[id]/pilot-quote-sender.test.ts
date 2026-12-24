import * as React from "react";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
vi.mock("./actions",()=>({createQuoteAction:async()=>null}));
const {QuoteSender}=await import("./quote");
const props={bookingId:"fictif",phone:null,name:"Client fictif",pickupAt:"2026-12-25T10:00:00Z",openUntil:null};
beforeEach(()=>vi.stubGlobal("React",React));afterEach(()=>vi.unstubAllGlobals());
it("création d'un lien n'est pas confirmation d'envoi",()=>{
 const html=renderToStaticMarkup(createElement(QuoteSender,{...props,openUntil:"2026-12-24T10:00:00Z"}));
 expect(html).toContain("Un lien a été créé");expect(html).toContain("envoi n’est pas vérifié");expect(html).toContain("désactive l’ancien");
 expect(html).not.toContain("déjà envoyé");
});
it("indique le lien expiré ou révoqué avant de créer un nouveau lien",()=>{
 expect(renderToStaticMarkup(createElement(QuoteSender,{...props,previous:"expired"}))).toContain("Le précédent lien a expiré");
 expect(renderToStaticMarkup(createElement(QuoteSender,{...props,previous:"revoked"}))).toContain("Le précédent lien a été révoqué");
});
