import {beforeEach,describe,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const {passengerBookings,passengerBookingView,passengerBookingPage}=await import("./passenger-bookings");
const id="11111111-1111-4111-8111-111111111111";
beforeEach(()=>db.reset());
describe("mes réservations côté passager",()=>{
  it.each([undefined,"past<script>",["past"]])("normalise une vue invalide %j",value=>expect(passengerBookingView(value)).toBe("upcoming"));
  it.each([undefined,"0","-1","99999",["2"]])("normalise une page invalide %j",value=>expect(passengerBookingPage(value)).toBe(1));
  it("lecture sous l'identité de session et mapping minimal",async()=>{
    db.replies.push([[{data:{counts:{upcoming:1,past:0},items:[{reference:"RV-2612-000042",pickup_at:"2026-12-24T11:00:00Z",status:"draft",pickup:"Gare",dropoff:"Aéroport",company:"Société fictive",tracking_token:"a".repeat(24),client_id:"forbidden"}]}}]]);
    const r=await passengerBookings(id,"upcoming",1);
    expect(db.calls[0]!.userId).toBe(id);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.passenger_own_bookings");
    expect(r.items[0]).toEqual({reference:"RV-2612-000042",pickupAt:new Date("2026-12-24T11:00:00Z"),status:"draft",pickup:"Gare",dropoff:"Aéroport",company:"Société fictive",trackingHref:"/suivi/"+"a".repeat(24)});
  });
  it("refuse un jeton qui pourrait mener hors du site",async()=>{
    db.replies.push([[{data:{counts:{upcoming:1,past:0},items:[{reference:"RV-2612-000042",pickup_at:"2026-12-24T11:00:00Z",status:"draft",pickup:"Gare",dropoff:"Aéroport",company:"A",tracking_token:"https://evil.test"}]}}]]);
    expect((await passengerBookings(id)).items[0]!.trackingHref).toBeNull();
  });
  it("ne transmet qu’une référence de remplacement valide",async()=>{
    const row={reference:"RV-2612-000042",pickup_at:"2026-12-24T11:00:00Z",status:"cancelled",pickup:"Gare",dropoff:"Aéroport",company:"A",tracking_token:null,network_requested:true};
    db.replies.push([[{data:{counts:{upcoming:0,past:2},items:[{...row,replacement_reference:"RV-2612-000043"},{...row,replacement_reference:"https://evil.test"}]}}]]);
    const r=await passengerBookings(id,"past");
    expect(r.items[0]?.replacementReference).toBe("RV-2612-000043");
    expect(r.items[1]?.replacementReference).toBeUndefined();
  });
  it("panne ≠ historique vide", async()=>{db.replies.push([[]]);await expect(passengerBookings(id)).rejects.toThrow("Historique indisponible");});
});

describe("reprise de trajet privé",()=>{
  const past={reference:"RV-2612-000042",pickup_at:"2026-12-24T11:00:00Z",status:"completed",pickup:"Gare de Nantes",dropoff:"Aéroport Nantes Atlantique",company:"Société fictive",tracking_token:"a".repeat(24)};
  it("retrouve le trajet seulement sous l’identité authentifiée et ne retourne que les deux adresses",async()=>{
    db.replies.push([[{data:{counts:{upcoming:0,past:1},items:[past]}}]]);
    const {repeatPassengerRoute}=await import("./passenger-bookings");
    expect(await repeatPassengerRoute(id,{reference:past.reference,page:"2"})).toEqual({from:"Gare de Nantes",to:"Aéroport Nantes Atlantique"});
    expect(db.calls[0]!.userId).toBe(id);
    expect(db.calls[0]!.queries[0]!.values).toEqual(["past",2]);
  });
  it("inverse les deux adresses pour une demande retour",async()=>{
    db.replies.push([[{data:{counts:{upcoming:0,past:1},items:[past]}}]]);
    const {repeatPassengerRoute}=await import("./passenger-bookings");
    expect(await repeatPassengerRoute(id,{reference:past.reference,sens:"retour"})).toEqual({from:past.dropoff,to:past.pickup});
  });
  it("refuse un numéro malformé, les paramètres multiples et les pages hors limite",async()=>{
    const {repeatPassengerRoute}=await import("./passenger-bookings");
    for(const input of [{reference:"https://evil.test"},{reference:[past.reference]},{reference:past.reference,page:"10000"},{reference:past.reference,sens:"other"}]){
      expect(await repeatPassengerRoute(id,input)).toBeNull();
    }
    expect(db.calls).toHaveLength(0);
  });
  it("ne retrouve pas le dossier d'un autre compte ou d'une page périmée",async()=>{
    db.replies.push([[{data:{counts:{upcoming:0,past:1},items:[{...past,reference:"RV-2612-000043"}]}}]]);
    const {repeatPassengerRoute}=await import("./passenger-bookings");
    expect(await repeatPassengerRoute(id,{reference:past.reference})).toBeNull();
  });
  it.each([{status:"cancelled"},{status:"draft"},{replacement_reference:"RV-2612-000043"},{pickup:""},{dropoff:"x".repeat(201)}])("ne reprend pas une course non terminée, remplacée ou aux adresses invalides",async patch=>{
    db.replies.push([[{data:{counts:{upcoming:0,past:1},items:[{...past,...patch}]}}]]);
    const {repeatPassengerRoute}=await import("./passenger-bookings");
    expect(await repeatPassengerRoute(id,{reference:past.reference})).toBeNull();
  });
});
