import * as React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {beforeEach,afterEach,it,expect,vi} from "vitest";
vi.mock("./actions",()=>({requestEmailLogin:async()=>null,verifyEmailLogin:async()=>null,confirmEmailSession:async()=>null}));
vi.mock("next/navigation",()=>({notFound:()=>{throw Error("NOT_FOUND")}}));
const {default:Page}=await import("./page");
beforeEach(()=>{vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
it("n’annonce pas de lien magique tant que le fournisseur est désactivé",async()=>{
 vi.stubEnv("RELAIS_PILOT_MAGIC_LINK","0");
 const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({})}));
 expect(html).toContain("Recevoir un code");expect(html).not.toContain("Lien magique");expect(html).not.toContain("Vérifier ma session");
});
it("un formulaire unique présente les deux méthodes et conserve le rôle passager",async()=>{
 vi.stubEnv("RELAIS_PILOT_MAGIC_LINK","1");
 const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({espace:"passager",erreur:"lien"})}));
 expect(html).toContain("Lien magique");expect(html).toContain("Code par e-mail");expect(html).toContain("incorrect ou expiré");expect(html).toContain('name="espace" value="passager"');
 expect(html.match(/id="email"/g)).toHaveLength(1);
});
