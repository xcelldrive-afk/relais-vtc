import {beforeEach,it,expect,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb(),owner=vi.fn(),list=vi.fn(),download=vi.fn(),enabled=vi.fn();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a),sqlOwner:()=>owner}));
vi.mock("./vehicle-documents",()=>({listVehicleDocuments:(...a:unknown[])=>list(...a),vehicleDocumentDownload:(...a:unknown[])=>download(...a),vehicleDocumentStorageEnabled:()=>enabled()}));
import {reviewVehicleDocument,listVehicleCompliance,confirmVehicleRegistration} from "./vehicle-review";
const A="11111111-1111-4111-8111-111111111111",V="22222222-2222-4222-8222-222222222222",D="33333333-3333-4333-8333-333333333333",ADMIN="44444444-4444-4444-8444-444444444444";
const data={id:D,vehicleId:V,make:"Tesla",model:"Y",plate:"AB-123-CD",kind:"carte_grise",status:"submitted",isCurrent:true};const input={doc:D,vehicle:V,make:"Tesla",model:"Y",plate:"AB-123-CD",decision:"approve",note:"",confirm:"yes"};
beforeEach(()=>{vi.clearAllMocks();db.reset();enabled.mockReturnValue(true);list.mockResolvedValue([data]);download.mockResolvedValue({bytes:new Uint8Array([37,80,68,70,45]),ext:"pdf"});owner.mockResolvedValue([{result:"approved"}]);});
it("désactivation, décision inconnue, absence de confirmation ou refus sans motif : pas de lecture",async()=>{enabled.mockReturnValueOnce(false);expect(await reviewVehicleDocument(ADMIN,A,input)).toBe("unavailable");for(const patch of [{decision:"bad"},{confirm:""},{decision:"reject",note:""}])expect(await reviewVehicleDocument(ADMIN,A,{...input,...patch})).toBe("invalid");expect(list).not.toHaveBeenCalled();expect(owner).not.toHaveBeenCalled();});
it("vérifie la version et identité affichées, puis intégrité avant décision",async()=>{expect(await reviewVehicleDocument(ADMIN,A,input)).toBe("approved");expect(list).toHaveBeenCalledWith(ADMIN,A);expect(download).toHaveBeenCalledWith(ADMIN,D);expect(owner.mock.calls[0]?.slice(1)).toEqual([ADMIN,A,V,D,true,"","Tesla","Y","AB-123-CD"]);});
it("version, propriétaire ou identité modifiés : ne lit pas le fichier",async()=>{list.mockResolvedValueOnce([{...data,isCurrent:false}]);expect(await reviewVehicleDocument(ADMIN,A,input)).toBe("stale");list.mockResolvedValueOnce([{...data,plate:"ZZ-123-ZZ"}]);expect(await reviewVehicleDocument(ADMIN,A,input)).toBe("stale");list.mockResolvedValueOnce([]);expect(await reviewVehicleDocument(ADMIN,A,input)).toBe("unavailable");expect(download).not.toHaveBeenCalled();expect(owner).not.toHaveBeenCalled();});
it("fichier indisponible : aucune validation",async()=>{download.mockResolvedValueOnce(null);expect(await reviewVehicleDocument(ADMIN,A,input)).toBe("unavailable");expect(owner).not.toHaveBeenCalled();});
it("modification concurrente détectée par SQL",async()=>{owner.mockResolvedValueOnce([{result:"stale"}]);expect(await reviewVehicleDocument(ADMIN,A,input)).toBe("stale");});
it("refus motivé et confirmé",async()=>{owner.mockResolvedValueOnce([{result:"rejected"}]);expect(await reviewVehicleDocument(ADMIN,A,{...input,decision:"reject",note:"Plaque incorrecte"})).toBe("rejected");expect(owner.mock.calls[0]?.slice(5,7)).toEqual([false,"Plaque incorrecte"]);});
it("projection conformité distincte de l'activation",async()=>{db.replies.push([[{vehicle_id:V,make:"Tesla",model:"Y",plate:"AB-123-CD",is_active:false,states:{carte_grise:"approved",assurance_vehicule:"date_missing",controle_technique:"missing"},storage_key:"secret"}]]);const result=await listVehicleCompliance(ADMIN,A);expect(result[0]).toMatchObject({vehicleId:V,active:false,states:{carte_grise:"approved",assurance_vehicule:"date_missing",controle_technique:"missing"}});expect(db.calls[0]?.userId).toBe(ADMIN);expect(JSON.stringify(result)).not.toContain("secret");});

const registration={doc:D,vehicle:V,make:"Tesla",model:"Y",plate:"AB-123-CD",firstRegisteredOn:"2026-07-01",confirm:"yes"};
it("date issue d'une carte grise approuvée, actuelle et lisible puis contrôle atomique",async()=>{
 list.mockResolvedValueOnce([{...data,status:"approved"}]);owner.mockResolvedValueOnce([{result:"saved"}]);
 expect(await confirmVehicleRegistration(ADMIN,A,registration)).toBe("saved");
 expect(list).toHaveBeenCalledWith(ADMIN,A);expect(download).toHaveBeenCalledWith(ADMIN,D);
 expect(owner.mock.calls[0]?.slice(1)).toEqual([ADMIN,A,V,D,"2026-07-01","Tesla","Y","AB-123-CD"]);
});
it("refuse date impossible, future ou confirmation absente sans accès document",async()=>{
 for(const patch of [{firstRegisteredOn:"2026-02-31"},{firstRegisteredOn:"2099-12-01"},{confirm:""}])expect(await confirmVehicleRegistration(ADMIN,A,{...registration,...patch})).toBe("invalid");
 expect(list).not.toHaveBeenCalled();expect(owner).not.toHaveBeenCalled();
});
it("refuse la version non approuvée, remplacée, une autre pièce ou une identité différente",async()=>{
 for(const patch of [{status:"submitted"},{status:"approved",isCurrent:false},{status:"approved",kind:"assurance_vehicule"},{status:"approved",plate:"OTHER-PLATE"}]){
  list.mockResolvedValueOnce([{...data,...patch}]);expect(await confirmVehicleRegistration(ADMIN,A,registration)).toBe("stale");
 }
 expect(download).not.toHaveBeenCalled();expect(owner).not.toHaveBeenCalled();
});
it("fichier indisponible : aucune date confirmée",async()=>{list.mockResolvedValueOnce([{...data,status:"approved"}]);download.mockResolvedValueOnce(null);expect(await confirmVehicleRegistration(ADMIN,A,registration)).toBe("unavailable");expect(owner).not.toHaveBeenCalled()});
it("propage la date du premier CT calculée à partir de la carte grise",async()=>{
 db.replies.push([[{vehicle_id:V,make:"Tesla",model:"Y",plate:"AB-123-CD",is_active:false,states:{carte_grise:"approved",assurance_vehicule:"approved",controle_technique:"not_yet_due"},first_inspection_due:"2027-07-01",storage_key:"secret"}]]);
 const r=await listVehicleCompliance(ADMIN,A);expect(r[0]).toMatchObject({vehicleId:V,firstInspectionDue:"2027-07-01",states:{controle_technique:"not_yet_due"}});
 expect(db.calls[0]?.queries[0]?.text).toContain("app.vehicle_document_compliance_v2");expect(JSON.stringify(r)).not.toContain("secret");
});
it("une non-exigibilité sans date vérifiée n'est jamais présentée",async()=>{db.replies.push([[{vehicle_id:V,make:"Tesla",model:"Y",plate:"AB-123-CD",is_active:false,states:{carte_grise:"approved",assurance_vehicule:"approved",controle_technique:"not_yet_due"},first_inspection_due:null}]]);await expect(listVehicleCompliance(A,A)).rejects.toThrow("Dossier indisponible")});
