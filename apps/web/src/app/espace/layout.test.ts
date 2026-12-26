import * as React from "react";import {createElement,type ReactNode} from "react";import {renderToStaticMarkup} from "react-dom/server";import {beforeEach,afterEach,it,expect,vi} from "vitest";
vi.mock("next/link",()=>({default:({children,href,...rest}:{children:ReactNode;href:string})=>createElement("a",{href,...rest},children)}));
vi.mock("@/components/bell",()=>({Bell:()=>null}));vi.mock("@/components/feedback-link",()=>({FeedbackLink:()=>null}));
vi.mock("@/components/workspace-nav",()=>({WorkspaceNav:()=>createElement("nav",{},"LEGACY_NAV")}));
vi.mock("@/components/workspace-shell",()=>({WorkspaceShell:({children}:{children:ReactNode})=>createElement("div",{},"PILOT_NAV",children)}));
const {default:Layout}=await import("./layout");
beforeEach(()=>vi.stubGlobal("React",React));afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it("nouvelle navigation uniquement dans l'environnement pilote",()=>{vi.stubEnv("RELAIS_PILOT","1");let h=renderToStaticMarkup(createElement(Layout,null,"Contenu"));expect(h).toContain("PILOT_NAV");expect(h).not.toContain("LEGACY_NAV");vi.stubEnv("RELAIS_PILOT","0");h=renderToStaticMarkup(createElement(Layout,null,"Contenu"));expect(h).toContain("LEGACY_NAV");expect(h).not.toContain("PILOT_NAV");});
