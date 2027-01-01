import {beforeEach,describe,expect,it,vi} from "vitest";
const fake=vi.hoisted(()=>({query:vi.fn(),near:vi.fn()}));
vi.mock("@/lib/db",()=>({sqlOwner:()=>fake.query}));
vi.mock("./gps-presence",()=>({liveNearDriversOf:fake.near}));
import {readQaGpsStatus} from "./qa-eligibility";
import {qaScenario,qaSlot} from "./qa-dispatch";
import {qaPilotFixture} from "./qa-env.fixture";

const id="11111111-1111-1111-1111-111111111111";
const now=Date.parse("2026-12-31T12:00:00Z");
const env={...qaPilotFixture,RELAIS_QA_DRIVER_IDS:id,RELAIS_QA_FROM:"2026-12-31T08:00:00Z",RELAIS_QA_UNTIL:"2026-12-31T17:00:00Z",RELAIS_QA_DISPATCH_SECRET:"x".repeat(32)};
beforeEach(()=>{vi.resetAllMocks();fake.query.mockRejectedValue(new Error("Unexpected query"));fake.near.mockRejectedValue(new Error("Unexpected GPS read"));});
describe("Diagnostic GPS en lecture seule",()=>{
 it("ne consulte ni la base ni le GPS hors du créneau autorisé",async()=>{
  for(const [e,t] of [[{},now],[env,Date.parse(env.RELAIS_QA_UNTIL)],[env,Date.parse(env.RELAIS_QA_FROM)-1],[{...env,RELAIS_QA_DISPATCH_SECRET:"short"},now]] as const)
   expect(await readQaGpsStatus(e,t)).toEqual({kind:"inactive"});
  expect(fake.query).not.toHaveBeenCalled();expect(fake.near).not.toHaveBeenCalled();
 });
 it("distingue comptes vérifiés, GPS récent proche et agenda compatible sans exposer de slugs",async()=>{
  const roster={...env,RELAIS_QA_DRIVER_IDS:[id,"22222222-2222-2222-2222-222222222222","33333333-3333-3333-3333-333333333333"].join(",")};
  fake.query.mockResolvedValueOnce([{slug:"test-a"},{slug:"test-b"},{slug:"test-c"}]).mockResolvedValueOnce([{slug:"test-b"}]).mockResolvedValueOnce([{slug:"test-b"},{slug:"test-b"},{slug:"not-eligible"}]);
  fake.near.mockResolvedValue([{slug:"test-a",km:1.2},{slug:"test-b",km:2}]);
  expect(await readQaGpsStatus(roster,now)).toEqual({kind:"ready",verified:3,nearby:2,compatible:1,contactable:1});
  expect(fake.near).toHaveBeenCalledWith(qaScenario(qaSlot(now)).pickup,["test-a","test-b","test-c"],30);
  expect(fake.query).toHaveBeenCalledTimes(3);
  expect(String(fake.query.mock.calls[2][0])).toContain("app.push_subscriptions");
  expect(fake.query.mock.calls[2][1]).toEqual(["test-b"]);
  expect(fake.query.mock.calls.every(c=>String(c[0]).includes("SELECT"))).toBe(true);
 });
 it("distingue zéro GPS récent d'une panne et ne demande pas les agendas inutiles",async()=>{
  fake.query.mockResolvedValueOnce([{slug:"test-a"}]);fake.near.mockResolvedValue([]);
  expect(await readQaGpsStatus(env,now)).toEqual({kind:"ready",verified:1,nearby:0,compatible:0,contactable:0});
  expect(fake.query).toHaveBeenCalledTimes(1);
 });
 it("un chauffeur libre sans appareil enregistré ne peut pas être annoncé comme joignable",async()=>{
  fake.query.mockResolvedValueOnce([{slug:"test-a"}]).mockResolvedValueOnce([{slug:"test-a"}]).mockResolvedValueOnce([]);
  fake.near.mockResolvedValueOnce([{slug:"test-a",km:1}]);
  expect(await readQaGpsStatus(env,now)).toEqual({kind:"ready",verified:1,nearby:1,compatible:1,contactable:0});
 });
 it("une panne de lecture des appareils n'est pas un zéro vérifié",async()=>{
  fake.query.mockResolvedValueOnce([{slug:"test-a"}]).mockResolvedValueOnce([{slug:"test-a"}]);
  fake.near.mockResolvedValueOnce([{slug:"test-a",km:1}]);
  expect(await readQaGpsStatus(env,now)).toEqual({kind:"unavailable"});
 });
 it("ne montre jamais zéro si une lecture nécessaire échoue",async()=>{
  expect(await readQaGpsStatus(env,now)).toEqual({kind:"unavailable"});
  fake.query.mockResolvedValueOnce([{slug:"test-a"}]);
  expect(await readQaGpsStatus(env,now)).toEqual({kind:"unavailable"});
  fake.query.mockResolvedValueOnce([{slug:"test-a"}]);fake.near.mockResolvedValueOnce([{slug:"test-a",km:1}]);
  expect(await readQaGpsStatus(env,now)).toEqual({kind:"unavailable"});
 });
});