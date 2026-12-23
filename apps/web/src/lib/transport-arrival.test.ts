import { describe, it, expect, vi } from "vitest";
import { parseTransportQuery, parseFlightArrivals, parseRailArrivals, lookupTransportArrival } from "./transport-arrival";
const flight={kind:"flight",number:"AF 7501",date:"2026-12-24",location:"NTE"} as const;
const rail={kind:"train",number:"8911",date:"2026-12-24",location:"87481002"} as const;
const F=parseTransportQuery(flight)!; const T=parseTransportQuery(rail)!;
describe("transport arrival",()=>{
 it("normalise le numéro mais refuse les dates impossibles et les gares injectées",()=>{
  expect(F.number).toBe("AF7501");expect(parseTransportQuery({...flight,date:"2026-02-30"})).toBeNull();
  expect(parseTransportQuery({...rail,location:"../../"})).toBeNull();expect(parseTransportQuery({...flight,number:"ABC"})).toBeNull();
 });
 it("ne confond pas deux jours ni deux aéroports",()=>{
  const base={flight_iata:"AF7501",arr_iata:"NTE",arr_time:"2026-12-24 13:15"};
  expect(parseFlightArrivals({response:[{...base,arr_iata:"BES"},{...base,arr_time:"2026-12-25 13:15"},base]},F)).toEqual({status:"found",provider:"airlabs",scheduled:"2026-12-24T13:15",estimated:null,actual:null,quality:"scheduled",transportStatus:null});
 });
 it("ne prétend pas disposer d'un temps réel absent du plan gratuit",()=>{
  expect(parseFlightArrivals({response:[{flight_iata:"AF7501",arr_iata:"NTE",arr_time:"2026-12-24 13:15"}]},F)).toMatchObject({quality:"scheduled",estimated:null,transportStatus:null});
 });
 it("signale deux horaires distincts au lieu de choisir arbitrairement",()=>{
  expect(parseFlightArrivals({response:["13:15","15:15"].map(t=>({flight_iata:"AF7501",arr_iata:"NTE",arr_time:"2026-12-24 "+t}))},F)).toMatchObject({status:"ambiguous"});
 });
 it("distingue horaire SNCF prévu et estimé, y compris retard après minuit",()=>{
  expect(parseRailArrivals({arrivals:[{display_informations:{trip_short_name:"8911"},stop_date_time:{base_arrival_date_time:"20261224T235000",arrival_date_time:"20261225T002000",data_freshness:"realtime"}}]},T)).toMatchObject({status:"found",scheduled:"2026-12-24T23:50",estimated:"2026-12-25T00:20",quality:"realtime"});
 });
 it("ne déduit ni retard ni annulation si le train est introuvable",()=>{
  expect(parseRailArrivals({arrivals:[{display_informations:{trip_short_name:"89110"},stop_date_time:{arrival_date_time:"20261224T120000"}}]},T)).toMatchObject({status:"not_found"});
 });
 it("n'appelle pas le fournisseur sans clé, ni hors pilote",async()=>{
  const fetcher=vi.fn();expect(await lookupTransportArrival(F,{},fetcher)).toMatchObject({status:"disabled"});
  expect(await lookupTransportArrival(F,{RELAIS_PILOT_TRANSPORT_LOOKUP:"1",RELAIS_PILOT_AIRLABS_KEY:"secret"},fetcher)).toMatchObject({status:"disabled"});
  expect(fetcher).not.toHaveBeenCalled();
 });
 it("utilise le point d'accès gratuit AirLabs sans données du client",async()=>{
  const fetcher=vi.fn(async()=>new Response(JSON.stringify({response:[]})));
  expect(await lookupTransportArrival(F,{RELAIS_PILOT:"1",VERCEL_ENV:"preview",RELAIS_PILOT_TRANSPORT_LOOKUP:"1",RELAIS_PILOT_AIRLABS_KEY:"secret"},fetcher)).toMatchObject({status:"not_found"});
  const [url]=fetcher.mock.calls[0] as unknown as [URL];expect(url.hostname).toBe("airlabs.co");expect(url.searchParams.get("flight_iata")).toBe("AF7501");expect(url.searchParams.get("arr_iata")).toBe("NTE");
 });
 it("utilise la clé SNCF dans l'en-tête et traite les quotas sans fuite de secrets",async()=>{
  const fetcher=vi.fn(async()=>new Response("",{status:429}));
  expect(await lookupTransportArrival(T,{RELAIS_PILOT:"1",VERCEL_ENV:"preview",RELAIS_PILOT_TRANSPORT_LOOKUP:"1",RELAIS_PILOT_SNCF_KEY:"secret"},fetcher)).toMatchObject({status:"quota"});
  const [url,opts]=fetcher.mock.calls[0] as unknown as [URL,RequestInit];expect(url.hostname).toBe("api.sncf.com");expect(url.href).toContain("87481002");expect(url.href).not.toContain("secret");expect(new Headers(opts.headers).get("authorization")).toBeTruthy();
 });
});

describe("FlightByte gratuit (usage commercial permis)",()=>{
 const fbEnv={RELAIS_PILOT:"1",VERCEL_ENV:"preview",RELAIS_PILOT_TRANSPORT_LOOKUP:"1",RELAIS_PILOT_FLIGHTBYTE_KEY:"test-secret"};
 it("privilégie FlightByte, utilise la date de départ et valide la destination et le jour d'arrivée",async()=>{
  const fetcher=vi.fn(async()=>new Response(JSON.stringify({
   date:"2026-12-23",carrierCode:"AF",flightNumber:"7501",
   arrival:{airport:{iata:"NTE"},times:{scheduledGate:{local:"2026-12-24T00:15:00.000"},estimatedGate:{local:"2026-12-24T00:45:00.000"},actualGate:null}},
   status:{phase:"en_route",delayed:true,cancelled:false,diverted:false}
  })));
  const q=parseTransportQuery({...flight,departureDate:"2026-12-23"})!;
  expect(await lookupTransportArrival(q,fbEnv,fetcher)).toMatchObject({status:"found",provider:"flightbyte",scheduled:"2026-12-24T00:15",estimated:"2026-12-24T00:45",actual:null,transportStatus:"delayed"});
  const [url,opt]=fetcher.mock.calls[0] as unknown as [URL,RequestInit];expect(url.href).toContain("/AF/7501/2026-12-23");expect(url.searchParams.get("destination")).toBe("NTE");expect(new Headers(opt.headers).get("x-api-key")).toBe("test-secret");
 });
 it("refuse un résultat d'un autre vol, y compris si le prestataire le renvoie par erreur",async()=>{
  const fetcher=vi.fn(async()=>new Response(JSON.stringify({date:"2026-12-24",carrierCode:"AF",flightNumber:"7502",arrival:{airport:{iata:"NTE"},times:{scheduledGate:{local:"2026-12-24T12:15:00.000"}}}})));
  expect(await lookupTransportArrival(F,fbEnv,fetcher)).toMatchObject({status:"not_found",provider:"flightbyte"});
 });
 it("ne consomme pas un deuxième quota en cas de limite FlightByte",async()=>{
  const fetcher=vi.fn(async()=>new Response("",{status:402}));
  expect(await lookupTransportArrival(F,{...fbEnv,RELAIS_PILOT_AIRLABS_KEY:"air"},fetcher)).toMatchObject({status:"quota",provider:"flightbyte"});
  expect(fetcher).toHaveBeenCalledTimes(1);
 });
});
