import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach,beforeEach,expect,it,vi } from "vitest";
import type { Origin } from "@/lib/stats";
const guard=vi.fn(),stats=vi.fn(),origins=vi.fn(),reliability=vi.fn(),report=vi.fn();
vi.mock("next/server",()=>({connection:async()=>{}}));
vi.mock("next/link",()=>({default:({children,href,...rest}:{children:React.ReactNode;href:string})=>React.createElement("a",{href,...rest},children)}));
vi.mock("@/lib/driver-guard",()=>({driverIdOrRedirect:()=>guard()}));
vi.mock("@/lib/stats",()=>({getMonthlyStats:(...a:unknown[])=>stats(...a),getOrigins:(...a:unknown[])=>origins(...a)}));
vi.mock("@/lib/sharing/reliability",()=>({getReliability:(...a:unknown[])=>reliability(...a),reliabilityLabel:()=>""}));
vi.mock("@/lib/pilot-revenue",()=>({getPilotRevenueReport:(...a:unknown[])=>report(...a)}));
vi.mock("@/components/pilot-revenue",()=>({PilotRevenuePanel:()=>null}));
const {default:Page}=await import("./page");
const D="11111111-1111-4111-8111-111111111111";
async function html(){
 const root=Page() as React.ReactElement<{children:React.ReactNode}>;
 const suspense=React.Children.toArray(root.props.children).find(e=>React.isValidElement(e)&&e.type===React.Suspense) as React.ReactElement<{children:React.ReactElement}>;
 const child=suspense.props.children;
 const render=child.type as ()=>Promise<React.ReactElement>;
 return renderToStaticMarkup(await render());
}
beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal("React",React);vi.stubEnv("RELAIS_PILOT","1");
 guard.mockResolvedValue(D);stats.mockResolvedValue([]);reliability.mockResolvedValue(new Map());report.mockResolvedValue(null);
 origins.mockResolvedValue([{key:"colleague",label:"Courses de collègues",rides:1,cents:5495},{key:"platform",label:"Plateformes",rides:1,cents:null}] satisfies Origin[]);
});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
it("montant NET estimé et ligne incomplète sans prix brut",async()=>{
 const output=await html();
 expect(output).toContain("54,95");
 expect(output).not.toContain("70,00");
 expect(output).toContain("Incomplet");
 expect(output).toContain("NET estimé");
 expect(output).toContain("Aucun encaissement confirmé");
 expect(origins).toHaveBeenCalledWith(D,expect.any(Date));
});
it("panne distincte du vrai zéro",async()=>{
 origins.mockRejectedValueOnce(Error("offline"));
 const failed=await html();expect(failed).toContain("Origine des courses momentanément indisponible");
 expect(failed).not.toContain("Aucune course terminée roulée");
 origins.mockResolvedValue([]);expect(await html()).toContain("Aucune course terminée roulée");
});
it("session requise avant la lecture",async()=>{
 guard.mockRejectedValueOnce(Error("NOAUTH"));await expect(html()).rejects.toThrow("NOAUTH");
 expect(origins).not.toHaveBeenCalled();
});
