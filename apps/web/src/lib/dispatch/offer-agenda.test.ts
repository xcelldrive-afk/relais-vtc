import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...args: Parameters<typeof db.withUser>) => db.withUser(...args) }));
const { checkOfferAgenda } = await import("./offer-agenda");
const driver = "11111111-1111-1111-1111-111111111111";
const offer = { shareId: "offre-1", pickupAt: new Date("2026-12-21T09:00:00Z") };
const row = { starts_at: "2026-12-21T09:35:00Z", ends_at: "2026-12-21T10:00:00Z" };

beforeEach(() => db.reset());

describe("contrôle de l'agenda d'un chauffeur avant de prendre une offre", () => {
  it("lit les fenêtres du seul chauffeur connecté, en un aller-retour, sans lire les noms ou les notes", async () => {
    db.replies.push([[row], []]);
    const result = await checkOfferAgenda(driver, [offer, { shareId: "offre-2", pickupAt: new Date("2026-12-21T11:00:00Z") }]);
    expect(result).toEqual(new Map([["offre-1", "absence"], ["offre-2", null]]));
    expect(db.calls).toHaveLength(1);
    expect(db.calls[0]?.userId).toBe(driver);
    const [absences, bookings] = db.calls[0]!.queries;
    expect(absences!.values).toContain(driver);
    expect(bookings!.values).toContain(driver);
    expect(absences!.text).not.toContain("label");
    expect(bookings!.text).not.toMatch(/client|address|notes/i);
    expect(bookings!.text).toContain("COALESCE(b.assigned_driver_id, b.owner_driver_id)");
  });

  it("affiche un conflit pour une course déjà engagée", async () => {
    db.replies.push([[], [row]]);
    expect((await checkOfferAgenda(driver, [offer])).get(offer.shareId)).toBe("course");
  });

  it("prévient d'un rendez-vous privé, sans masquer une course ou une absence", async () => {
    db.replies.push([[], [], [row]], [[], [row], [row]], [[row], [], [row]]);
    expect((await checkOfferAgenda(driver, [offer])).get(offer.shareId)).toBe("prive");
    expect((await checkOfferAgenda(driver, [offer])).get(offer.shareId)).toBe("course");
    expect((await checkOfferAgenda(driver, [offer])).get(offer.shareId)).toBe("absence");
  });

  it("n'annonce pas un créneau libre si l'interrogation échoue ou atteint son plafond", async () => {
    db.replies.push(new Error("base indisponible"), [[], Array.from({ length: 301 }, () => row)]);
    expect((await checkOfferAgenda(driver, [offer])).get(offer.shareId)).toBe("inconnu");
    expect((await checkOfferAgenda(driver, [offer])).get(offer.shareId)).toBe("inconnu");
  });

  it("ne lit rien sans horaire vérifiable", async () => {
    const bad = { ...offer, pickupAt: new Date(NaN) };
    expect((await checkOfferAgenda(driver, [bad])).get(offer.shareId)).toBe("inconnu");
    expect(db.calls).toHaveLength(0);
  });
});

describe("file des offres chauffeur",()=>{
  const now=new Date("2026-12-23T09:00:00Z");
  const item=(shareId:string,netCents:number,targeted=false,expiry=120,pickup=180)=>({
    shareId,netCents,targeted,expiresAt:new Date(+now+expiry*60000),pickupAt:new Date(+now+pickup*60000)
  });
  const offers=[item("inconnu",19000,true),item("absent",28000,true),item("libre",9000,false,90),item("cible",10000,true,110),item("expirée",50000,false,0),item("plus-tard",10000,false,120,240)];
  const agenda=new Map<string,import("./availability").AgendaConflict>([["libre",null],["cible",null],["plus-tard",null],["absent","absence"]]);
  async function module(){
    const m=await import("./offer-agenda");
    expect(m).toHaveProperty("offerFeed");
    expect(m).toHaveProperty("offerFeedQuery");
    return m;
  }
  it("priorise les offres sans conflit détecté, puis ciblées, puis échéance",async()=>{
    const {offerFeed,offerFeedQuery}=await module();
    const result=offerFeed(offers,agenda,now,offerFeedQuery({}));
    expect(result.items.map(x=>x.offer.shareId)).toEqual(["cible","libre","plus-tard","inconnu","absent"]);
    expect(result.counts).toEqual({all:5,targeted:3,clear:3});
    expect(result.items.find(x=>x.offer.shareId==="inconnu")?.conflict).toBe("inconnu");
    expect(offers[0]?.shareId).toBe("inconnu");
  });
  it("trie par revenu net décroissant sans cacher les conflits",async()=>{
    const {offerFeed,offerFeedQuery}=await module();
    expect(offerFeed(offers,agenda,now,offerFeedQuery({tri:"net"})).items.map(x=>x.offer.shareId)).toEqual(["absent","inconnu","cible","plus-tard","libre"]);
  });
  it("filtre seulement les créneaux réellement contrôlés sans conflit",async()=>{
    const {offerFeed,offerFeedQuery}=await module();
    expect(offerFeed(offers,agenda,now,offerFeedQuery({vue:"clear",tri:"expiry"})).items.map(x=>x.offer.shareId)).toEqual(["libre","cible","plus-tard"]);
  });
  it("filtre les offres ciblées et conserve l'état inconnu",async()=>{
    const {offerFeed,offerFeedQuery}=await module();
    expect(offerFeed(offers,agenda,now,offerFeedQuery({vue:"targeted"})).items.map(x=>x.offer.shareId)).toEqual(["cible","inconnu","absent"]);
  });
  it("rejette les paramètres répétés ou non reconnus et ne suppose pas de créneau libre",async()=>{
    const {offerFeed,offerFeedQuery}=await module();
    expect(offerFeedQuery({vue:["clear","targeted"],tri:"invalide"})).toEqual({view:"all",sort:"priority"});
    expect(offerFeed(offers,new Map(),now,offerFeedQuery({vue:"clear"})).items).toEqual([]);
  });
  it("exclut une date d’expiration invalide ou un départ passé",async()=>{
    const {offerFeed,offerFeedQuery}=await module();
    const invalid=[{...item("invalid",9000),expiresAt:new Date(NaN)},item("passée",9000,false,30,-5)];
    expect(offerFeed(invalid,agenda,now,offerFeedQuery({})).items).toEqual([]);
  });
});
