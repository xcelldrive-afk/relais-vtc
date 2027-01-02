import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ sqlOwner: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }) }));
const auth=vi.fn(),link=vi.fn();
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>auth()}));
vi.mock("@/lib/client-links",()=>({passengerClientLink:(id:string)=>link(id)}));
const lib = { estimatePublicRide: vi.fn(), submitPublicRequest: vi.fn() };
vi.mock("@/lib/public-booking", async (orig) => ({
  ...(await orig<typeof import("@/lib/public-booking")>()),
  estimatePublicRide: (...a: unknown[]) => lib.estimatePublicRide(...a),
  submitPublicRequest: (...a: unknown[]) => lib.submitPublicRequest(...a),
}));

const { estimateAction, submitRequestAction } = await import("./actions");
const { PublicBookingError } = await import("@/lib/public-booking");

const ride = { pickup: { label: "Gare", lon: -1.5, lat: 47.2 }, dropoff: { label: "Aéroport", lon: -1.6, lat: 47.1 }, pickupAt: "2026-12-18T06:00", passengers: 1, luggage: 0, options: {} };
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllEnvs());

describe("estimateAction", () => {
  it("prix fixe", async () => {
    lib.estimatePublicRide.mockResolvedValue({ totalCents: 3239, lines: [], distanceM: 1, durationS: 1, routeSource: "google" });
    await expect(estimateAction("goloire-cab", ride)).resolves.toEqual({ totalCents: 3239, lines: [], routeSource: "google" });
  });

  it("chauffeur absent à cette date : message au vouvoiement", async () => {
    lib.estimatePublicRide.mockRejectedValue(new PublicBookingError("unavailable"));
    await expect(estimateAction("goloire-cab", ride)).resolves.toEqual({ error: "Le chauffeur n'est pas disponible à cette date. Choisissez une autre date ou un autre chauffeur." });
  });

  it("prise en charge trop proche : message au vouvoiement", async () => {
    lib.estimatePublicRide.mockRejectedValue(new PublicBookingError("pickupAt"));
    await expect(estimateAction("goloire-cab", ride)).resolves.toEqual({ error: "Choisissez une date et une heure au moins une heure à l'avance." });
  });
});

describe("estimateAction : limite par visiteur", () => {
  it("au-delà de 30 calculs en 10 minutes : message, plus d'appel au calcul d'itinéraire", async () => {
    lib.estimatePublicRide.mockResolvedValue({ totalCents: 1, lines: [], distanceM: 1, durationS: 1, routeSource: "google" });
    for (let i = 0; i < 30; i++) await estimateAction("goloire-cab", ride);
    const calls = lib.estimatePublicRide.mock.calls.length;
    await expect(estimateAction("goloire-cab", ride)).resolves.toEqual({ error: "Trop de calculs en peu de temps. Réessayez dans quelques minutes." });
    expect(lib.estimatePublicRide.mock.calls.length).toBe(calls);
  });
});

describe("submitRequestAction", () => {
  const requestId = "9ee5df4f-2ac0-41fb-8a4c-9b444c0bbab3";
  it("demande rattachée : identité issue de la session, pas du formulaire", async () => {
    vi.stubEnv("RELAIS_PILOT","1");
    auth.mockResolvedValue({id:"11111111-1111-4111-8111-111111111111",email:"verified@example.test",emailVerified:true});
    link.mockResolvedValue({slug:"goloire-cab"});
    lib.submitPublicRequest.mockResolvedValue({reference:"RV-2612-000020",trackingToken:null});
    expect(await submitRequestAction(null, form({slug:"goloire-cab",ride:JSON.stringify(ride),requestId,accountBooking:"yes",linkedAccountId:"forged"}))).toHaveProperty("confirmationHref");
    expect(lib.submitPublicRequest).toHaveBeenCalledWith("goloire-cab",expect.any(Object),undefined,"11111111-1111-4111-8111-111111111111");
  });
  it.each([null,{id:"user",emailVerified:false}])("compte absent ou non vérifié : aucun envoi",async user=>{
    vi.stubEnv("RELAIS_PILOT","1");auth.mockResolvedValue(user);
    expect(await submitRequestAction(null,form({slug:"goloire-cab",ride:JSON.stringify(ride),requestId,accountBooking:"yes"}))).toMatchObject({error:expect.any(String)});
    expect(lib.submitPublicRequest).not.toHaveBeenCalled();
  });
  it("compte SMS vérifié : réservation rattachée sans e-mail vérifié",async()=>{
    vi.stubEnv("RELAIS_PILOT","1");
    auth.mockResolvedValue({id:"11111111-1111-4111-8111-111111111111",emailVerified:false,verifiedPhone:"+33600000001"});
    link.mockResolvedValue({slug:"goloire-cab"});
    lib.submitPublicRequest.mockResolvedValue({reference:"RV-2612-000020",trackingToken:null});
    expect(await submitRequestAction(null, form({slug:"goloire-cab",ride:JSON.stringify(ride),requestId,accountBooking:"yes"}))).toHaveProperty("confirmationHref");
    expect(lib.submitPublicRequest).toHaveBeenCalledWith("goloire-cab",expect.any(Object),undefined,"11111111-1111-4111-8111-111111111111");
  });
  it("autre chauffeur : refus sans basculer en demande anonyme",async()=>{
    vi.stubEnv("RELAIS_PILOT","1");auth.mockResolvedValue({id:"user",email:"verified@example.test",emailVerified:true});link.mockResolvedValue({slug:"autre"});
    expect(await submitRequestAction(null,form({slug:"goloire-cab",ride:JSON.stringify(ride),requestId,accountBooking:"yes"}))).toMatchObject({error:expect.any(String)});
    expect(lib.submitPublicRequest).not.toHaveBeenCalled();
  });
  it("demande réseau : identité et choix explicite transmis au serveur",async()=>{
    vi.stubEnv("RELAIS_PILOT","1");
    auth.mockResolvedValue({id:"11111111-1111-4111-8111-111111111111",email:"verified@example.test",emailVerified:true});
    link.mockResolvedValue({slug:"goloire-cab"});
    lib.submitPublicRequest.mockResolvedValue({reference:"RV-2612-000020",trackingToken:null});
    expect(await submitRequestAction(null,form({slug:"goloire-cab",ride:JSON.stringify(ride),requestId,accountBooking:"yes",networkPreference:"network"}))).toHaveProperty("confirmationHref");
    expect(lib.submitPublicRequest).toHaveBeenCalledWith("goloire-cab",expect.any(Object),undefined,"11111111-1111-4111-8111-111111111111",true);
  });
  it("demande réseau anonyme : refus sans créer de demande",async()=>{
    vi.stubEnv("RELAIS_PILOT","1");
    expect(await submitRequestAction(null,form({slug:"goloire-cab",ride:JSON.stringify(ride),requestId,networkPreference:"network"}))).toMatchObject({error:expect.any(String)});
    expect(lib.submitPublicRequest).not.toHaveBeenCalled();
  });
  it("conserve l'origine IGN dans le prix approuvé sans la présenter comme Google",async()=>{
    lib.submitPublicRequest.mockResolvedValue({reference:"RV-2612-000020",trackingToken:null});
    expect(await submitRequestAction(null,form({slug:"goloire-cab",ride:JSON.stringify(ride),requestId,displayedTotal:"3239",displayedRouteSource:"ign"}))).toHaveProperty("confirmationHref");
    expect(lib.submitPublicRequest).toHaveBeenCalledWith("goloire-cab",expect.objectContaining({displayedQuote:{totalCents:3239,routeSource:"ign"}}));
  });
  it("succès : page de confirmation avec la référence", async () => {
    lib.submitPublicRequest.mockResolvedValue({ reference: "RV-2612-000020", trackingToken: "AbCdEfGhIjKlMnOpQrStUv_-" });
    await expect(submitRequestAction(null, form({ slug: "goloire-cab", ride: JSON.stringify(ride), requestId, clientName: "Mme Durand", phone: "0600000009", partnerCode: "ab12cd34", channel: "qr" }))).resolves.toEqual({
      confirmationHref: "/goloire-cab/merci?ref=RV-2612-000020&suivi=AbCdEfGhIjKlMnOpQrStUv_-",
    });
    expect(lib.submitPublicRequest).toHaveBeenCalledWith("goloire-cab", expect.objectContaining({ requestId, clientName: "Mme Durand", phone: "0600000009", pickupAt: "2026-12-18T06:00", partnerCode: "ab12cd34", channel: "qr" }));
  });

  it("robot : message neutre, rien n'est créé", async () => {
    lib.submitPublicRequest.mockRejectedValue(new PublicBookingError("bot"));
    await expect(submitRequestAction(null, form({ slug: "goloire-cab", ride: JSON.stringify(ride), requestId }))).resolves.toEqual({
      error: "La demande n'a pas pu être envoyée. Patientez quelques secondes et réessayez.",
    });
  });

  it("conflit de tentative dans le pilote : bloque la relance au lieu d’inviter à recharger", async () => {
    vi.stubEnv("RELAIS_PILOT", "1");
    lib.submitPublicRequest.mockRejectedValue(new PublicBookingError("request_reused"));
    const result = await submitRequestAction(null, form({ slug: "recette", ride: JSON.stringify(ride), requestId }));
    expect(result).toMatchObject({ conflict: true, error: expect.stringContaining("Ne recommencez pas") });
    expect(result?.error).not.toContain("rechargez");
  });

  it("hors pilote conserve le comportement de la version existante", async () => {
    vi.stubEnv("RELAIS_PILOT", "0"); vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
    lib.submitPublicRequest.mockRejectedValue(new PublicBookingError("request_reused"));
    const result = await submitRequestAction(null, form({ slug: "recette", ride: JSON.stringify(ride), requestId }));
    expect(result).not.toHaveProperty("conflict");
    expect(result?.error).toContain("rechargez la page");
  });

  it("reprise pilote : mêmes données côté serveur après coupure de la réponse", async () => {
    vi.stubEnv("RELAIS_PILOT", "1");
    const { sendPilotSubmission } = await import("./pilot-submission");
    const attempt = { requestId: null, retry: null };
    lib.submitPublicRequest.mockRejectedValueOnce(new Error("réponse perdue après écriture"))
      .mockResolvedValueOnce({ reference: "RV-2612-000020", trackingToken: null });
    const request = form({ slug: "recette", ride: JSON.stringify(ride), clientName: "Client fictif", phone: "0600000009", flight: "XX100", message: "Test", startedAt: "123456", displayedTotal: "3239", displayedRouteSource: "google" });
    const unknown = await sendPilotSubmission(attempt, null, request, submitRequestAction, () => requestId);
    expect(unknown).toMatchObject({ deliveryUnknown: true });
    const confirmed = await sendPilotSubmission(attempt, unknown, form({ slug: "recette", ride: JSON.stringify(ride) }), submitRequestAction, () => requestId);
    expect(confirmed).toEqual({ confirmationHref: "/recette/merci?ref=RV-2612-000020" });
    expect(lib.submitPublicRequest.mock.calls[0]).toEqual(lib.submitPublicRequest.mock.calls[1]);
    expect(lib.submitPublicRequest.mock.calls[1]![1]).toMatchObject({ requestId, message: "Vol : XX100 · Test", displayedQuote: { totalCents: 3239, routeSource: "google" } });
  });
  it("trajet illisible : message, aucun appel", async () => {
    await expect(submitRequestAction(null, form({ slug: "goloire-cab", ride: "{oups" }))).resolves.toEqual({ error: "Indiquez le départ et l'arrivée." });
    expect(lib.submitPublicRequest).not.toHaveBeenCalled();
  });
});

it("pilote : numéro de train transmis au chauffeur, sans requête vers le fournisseur",async()=>{
 vi.stubEnv("RELAIS_PILOT","1");
 lib.submitPublicRequest.mockResolvedValueOnce({reference:"RV-2612-000021",trackingToken:null});
 await submitRequestAction(null,form({slug:"recette",ride:JSON.stringify(ride),requestId:"9ee5df4f-2ac0-41fb-8a4c-9b444c0bbab3",clientName:"Client fictif",phone:"0600000009",train:"8911",message:"Gare de Nantes"}));
 expect(lib.submitPublicRequest).toHaveBeenLastCalledWith("recette",expect.objectContaining({message:"Train : 8911 · Gare de Nantes"}));
 vi.unstubAllEnvs();
});

describe("réservation autonome pilote",()=>{
 const requestId="9ee5df4f-2ac0-41fb-8a4c-9b444c0bbab3",id="11111111-1111-4111-8111-111111111111";
 beforeEach(()=>{vi.stubEnv("VERCEL_ENV","preview");vi.stubEnv("VERCEL_GIT_COMMIT_REF","release/pilote-chauffeurs-v1");vi.stubEnv("RELAIS_PILOT_ACCOUNT_BOOKING","1");auth.mockResolvedValue({id,email:"verified@example.test",emailVerified:true});link.mockResolvedValue(null);lib.submitPublicRequest.mockResolvedValue({reference:"RV-2612-000020",trackingToken:null});});
 const send=(extra:Record<string,string>)=>submitRequestAction(null,form({slug:"goloire-cab",ride:JSON.stringify(ride),requestId,...extra}));
 it("utilise exclusivement l’identité de session",async()=>{expect(await send({accountBooking:"unlinked",historyAccountId:"forged"})).toHaveProperty("confirmationHref");expect(lib.submitPublicRequest).toHaveBeenCalledWith("goloire-cab",expect.any(Object),undefined,undefined,false,id);});
 it.each([{accountBooking:"unlinked",networkPreference:"network"},{}] as Record<string,string>[])("refuse réseau ou déclassement en invité pour un compte vérifié",async extra=>{expect(await send(extra)).toHaveProperty("error");expect(lib.submitPublicRequest).not.toHaveBeenCalled();});
 it("ne contourne pas un référent nouveau",async()=>{link.mockResolvedValue({slug:"autre"});expect(await send({accountBooking:"unlinked"})).toHaveProperty("error");expect(lib.submitPublicRequest).not.toHaveBeenCalled();});
 it("refuse la session absente ou fonctionnalité désactivée",async()=>{auth.mockResolvedValue(null);expect(await send({accountBooking:"unlinked"})).toHaveProperty("error");vi.stubEnv("RELAIS_PILOT_ACCOUNT_BOOKING","0");expect(await send({accountBooking:"unlinked"})).toHaveProperty("error");expect(lib.submitPublicRequest).not.toHaveBeenCalled();});
});
