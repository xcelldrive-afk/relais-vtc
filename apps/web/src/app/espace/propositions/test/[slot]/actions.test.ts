import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const fake=vi.hoisted(()=>({auth:vi.fn(),withUser:vi.fn(),query:vi.fn(),redirect:vi.fn()}));
vi.mock("@/lib/driver-guard",()=>({driverIdOrRedirect:fake.auth}));
vi.mock("@/lib/db",()=>({withUser:fake.withUser}));
vi.mock("next/navigation",()=>({redirect:fake.redirect}));
import {qaPilotFixture} from "@/lib/orders/qa-env.fixture";
import {answerExercise} from "./actions";

const id="11111111-1111-1111-1111-111111111111";
const slot="1999999", target="/espace/propositions/test/"+slot;
function form(s:string,a:string){const f=new FormData();f.set("slot",s);f.set("answer",a);return f;}
beforeEach(()=>{
 vi.resetAllMocks();
 for(const [key,value] of Object.entries(qaPilotFixture))vi.stubEnv(key,value);
 fake.auth.mockResolvedValue(id);
 fake.redirect.mockImplementation((path:string)=>{throw new Error("REDIRECT "+path);});
 fake.withUser.mockImplementation(async (_id,build)=>Promise.all(build(fake.query)));
 fake.query.mockResolvedValue([{answer_gps_test:true}]);
});
afterEach(()=>vi.unstubAllEnvs());
describe("Réponse à une proposition GPS fictive",()=>{
 it("refuse toute écriture hors base pilote même pour un chauffeur connecté",async()=>{
  vi.stubEnv("DATABASE_URL","postgresql://test:fixture@ep-other.neon.tech/relais_pilote");
  await expect(answerExercise(form(slot,"accepted"))).rejects.toThrow("REDIRECT /espace/propositions");
  expect(fake.withUser).not.toHaveBeenCalled();
 });
 it("signale une réponse incertaine en cas de panne sans relancer l’écriture",async()=>{
  fake.query.mockRejectedValueOnce(new Error("network unavailable"));
  await expect(answerExercise(form(slot,"accepted"))).rejects.toThrow("REDIRECT "+target+"?reponse=incertaine");
  expect(fake.query).toHaveBeenCalledTimes(1);
 });
 it("revient à l’état enregistré par la base après acceptation",async()=>{
  await expect(answerExercise(form(slot,"accepted"))).rejects.toThrow("REDIRECT "+target);
  expect(fake.withUser).toHaveBeenCalledWith(id,expect.any(Function));
  expect(fake.query.mock.calls[0].slice(1)).toEqual([slot,"accepted"]);
 });
 it("revient à l’état enregistré même si une réponse tardive ou répétée est refusée",async()=>{
  fake.query.mockResolvedValueOnce([{answer_gps_test:false}]);
  await expect(answerExercise(form(slot,"declined"))).rejects.toThrow("REDIRECT "+target);
  expect(fake.query).toHaveBeenCalledTimes(1);
 });
 it("n'écrit rien pour un créneau/choix invalide",async()=>{
  await expect(answerExercise(form("invalid","accepted"))).rejects.toThrow("REDIRECT /espace/propositions");
  await expect(answerExercise(form(slot,"other"))).rejects.toThrow("REDIRECT /espace/propositions");
  expect(fake.withUser).not.toHaveBeenCalled();
 });
 it("n'écrit rien si l'identité chauffeur n'est pas établie",async()=>{
  fake.auth.mockRejectedValueOnce(new Error("REDIRECT /connexion"));
  await expect(answerExercise(form(slot,"accepted"))).rejects.toThrow("REDIRECT /connexion");
  expect(fake.withUser).not.toHaveBeenCalled();
 });
});
