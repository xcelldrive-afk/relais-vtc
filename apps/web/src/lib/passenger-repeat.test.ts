import {expect,it} from "vitest";
import {selectRepeatSpotlight,type RepeatCandidate} from "./passenger-repeat";
const ride=(reference:string,date:string,changes:Partial<RepeatCandidate>={}):RepeatCandidate=>({reference,pickupAt:new Date(date),status:"completed",pickup:"Gare de Nantes",dropoff:"Aéroport Nantes Atlantique",...changes});
it("choisit le dernier trajet terminé, sans transmettre les adresses dans les liens",()=>{
 const rows=[ride("RV-2612-000001","2026-12-19"),ride("RV-2612-000002","2026-12-20"),ride("RV-2612-000003","2026-12-21",{status:"cancelled"}),ride("RV-2612-000004","2026-12-22",{replacementReference:"RV-2612-000005"})];
 expect(selectRepeatSpotlight(rows)).toEqual({reference:"RV-2612-000002",pickup:"Gare de Nantes",dropoff:"Aéroport Nantes Atlantique",pickupAt:new Date("2026-12-20"),outboundHref:"/passager/courses/reprendre?reference=RV-2612-000002&page=1",returnHref:"/passager/courses/reprendre?reference=RV-2612-000002&page=1&sens=retour"});
 expect(rows[0]?.reference).toBe("RV-2612-000001");
});
it("écarte les dossiers invalides et ne confond pas une demande avec une course terminée",()=>{
 const rows=[ride("https://evil.test","2026-12-20"),ride("RV-2612-000002","invalid"),ride("RV-2612-000003","2026-12-20",{pickup:" "}),ride("RV-2612-000004","2026-12-20",{dropoff:"X".repeat(201)}),ride("RV-2612-000005","2026-12-20",{status:"draft"})];
 expect(selectRepeatSpotlight(rows)).toBeNull();
 expect(selectRepeatSpotlight([])).toBeNull();
});
