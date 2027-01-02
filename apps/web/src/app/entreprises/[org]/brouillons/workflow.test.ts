import { describe, expect, it } from "vitest";
import * as workflow from "./workflow";
import { businessDraftWorkflow, paginateBusinessDrafts, parseBusinessDraftView, type WorkflowInput } from "./workflow";

const base: WorkflowInput = { approval_state:"draft", archived:false, past:false, ops_sent:false, ops_seen:false, quote_amount:null, quote_expires:null, quote_expired:null, quote_response:null };
const quote = { approval_state:"approved", ops_sent:true, ops_seen:true, quote_amount:4500, quote_expires:"2026-12-25T10:00", quote_expired:false } as const;

describe("entreprise : prochaines actions",()=>{
  it("sépare préparation et validation interne",()=>{
    expect(businessDraftWorkflow(base,"booker")).toMatchObject({group:"action",submit:true,edit:true,approve:false});
    expect(businessDraftWorkflow({...base,approval_state:"submitted"},"booker")).toMatchObject({group:"waiting",approve:false});
    expect(businessDraftWorkflow({...base,approval_state:"submitted"},"manager")).toMatchObject({group:"action",approve:true,returnForChanges:true});
    expect(businessDraftWorkflow({...base,approval_state:"approved"},"manager")).toMatchObject({group:"action",send:true});
    expect(businessDraftWorkflow({...base,approval_state:"approved"},"booker")).toMatchObject({group:"waiting",send:false});
  });
  it("ne propose pas de décision si le départ est passé, mais autorise la reprise d'un brouillon",()=>{
    expect(businessDraftWorkflow({...base,past:true},"booker")).toMatchObject({group:"history",edit:true,submit:false});
    expect(businessDraftWorkflow({...base,past:true,approval_state:"submitted"},"manager")).toMatchObject({group:"history",approve:false,returnForChanges:true});
    expect(businessDraftWorkflow({...base,...quote,past:true},"manager")).toMatchObject({group:"history",respond:false});
  });
  it("un centre archivé doit être corrigé avant validation ou envoi",()=>{
    expect(businessDraftWorkflow({...base,archived:true},"manager")).toMatchObject({group:"history",edit:true,submit:false});
    expect(businessDraftWorkflow({...base,archived:true,approval_state:"approved"},"manager")).toMatchObject({group:"history",send:false});
    expect(businessDraftWorkflow({...base,...quote,archived:true},"manager").respond).toBe(false);
  });
  it("distingue devis à décider, réponse définitive et échéance",()=>{
    expect(businessDraftWorkflow({...base,...quote},"manager")).toMatchObject({group:"action",respond:true});
    expect(businessDraftWorkflow({...base,...quote,quote_expired:true},"manager")).toMatchObject({group:"history",respond:false});
    expect(businessDraftWorkflow({...base,...quote,quote_response:"proceed",quote_expired:true},"manager")).toMatchObject({group:"waiting",respond:false});
    expect(businessDraftWorkflow({...base,...quote,quote_response:"decline"},"manager")).toMatchObject({group:"history",respond:false});
  });
  it("ne déduit aucun devis invisible au réservant",()=>{
    expect(businessDraftWorkflow({...base,approval_state:"approved",ops_sent:true,ops_seen:true},"booker")).toMatchObject({group:"waiting",respond:false,label:"Vue par Relais VTC"});
    expect(businessDraftWorkflow({...base,...quote},"booker").respond).toBe(false);
  });
  it("signale un devis incomplet sans action",()=>{
    expect(businessDraftWorkflow({...base,...quote,quote_expires:null},"manager")).toMatchObject({group:"history",respond:false});
  });
  it("filtre et compte avant pagination, page hors limite ramenée à la dernière",()=>{
    const rows = Array.from({length:34},(_,i)=>({...base,id:String(i),date:"2026-12-25T12:00",approval_state:i<23?"submitted":"approved"} as const));
    const data=paginateBusinessDrafts(rows,"booker","waiting",99,10);
    expect(data.counts).toEqual({all:34,action:0,waiting:34,history:0});
    expect(data.page).toBe(4);
    expect(data.items).toHaveLength(4);
    expect(parseBusinessDraftView(["history","action"])).toBe("all");
  });
  it("affiche la vraie course dès qu'elle existe, même si le devis a expiré ou si l'heure est passée",()=>{
    const booked={...base,...quote,quote_response:"proceed",quote_expired:true,past:true} as const;
    expect(businessDraftWorkflow({...booked,booking_status:"on_board"},"manager")).toMatchObject({group:"waiting",label:"Course à bord",respond:false,send:false});
    expect(businessDraftWorkflow({...booked,booking_status:"completed"},"booker")).toMatchObject({group:"history",label:"Course terminée"});
  });
});

describe("entreprise : répéter un trajet terminé",()=>{
  const id="11111111-1111-4111-8111-111111111111";
  const center="22222222-2222-4222-8222-222222222222";
  const row={...base,id,center_id:center,pickup:"Gare de Nantes",dropoff:"Aéroport Nantes",passengers:3,booking_status:"completed",date:"2026-12-01T10:00",traveller_name:"Nom privé",traveller_phone:"0600000000",quote_amount:4500,tracking_token:"jeton-privé"};
  const prepare=(workflow as unknown as {prepareBusinessRepeat:(rows:readonly typeof row[],centers:readonly {id:string}[],source:unknown,direction:unknown)=>unknown}).prepareBusinessRepeat;
  it("réutilise uniquement les adresses, la capacité et un centre actif",()=>{
    expect(typeof prepare).toBe("function");
    expect(prepare([row],[{id:center}],id,"aller")).toEqual({center_id:center,pickup:"Gare de Nantes",dropoff:"Aéroport Nantes",passengers:3});
  });
  it("inverse le trajet retour sans réutiliser l’ancienne date ni les données du voyageur",()=>{
    expect(prepare([row],[{id:center}],id,"retour")).toEqual({center_id:center,pickup:"Aéroport Nantes",dropoff:"Gare de Nantes",passengers:3});
  });
  it("exige un nouveau centre si le centre original est archivé ou invisible",()=>{
    expect(prepare([row],[],id,"aller")).toEqual({center_id:"",pickup:"Gare de Nantes",dropoff:"Aéroport Nantes",passengers:3});
    expect(prepare([{...row,archived:true}],[{id:center}],id,"aller")).toMatchObject({center_id:""});
  });
  it("refuse identifiant absent de la liste autorisée, ambigu ou direction inconnue",()=>{
    expect(prepare([], [{id:center}],id,"aller")).toBeNull();
    expect(prepare([row],[{id:center}],[id],"aller")).toBeNull();
    expect(prepare([row],[{id:center}],id,"invalid")).toBeNull();
    expect(prepare([row],[{id:center}],id,["aller","retour"])).toBeNull();
  });
  it("refuse toute course non terminée",()=>{
    for(const status of ["confirmed","cancelled","no_show","accepted",null]){
      expect(prepare([{...row,booking_status:status} as typeof row],[{id:center}],id,"aller")).toBeNull();
    }
  });
});
