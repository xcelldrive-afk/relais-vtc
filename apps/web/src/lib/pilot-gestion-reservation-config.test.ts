import {describe,it,expect} from "vitest";
import {assertDriverPilotConfig,isDriverPilot} from "./pilot-config";
describe("branche de gestion de réservation",()=>{
 it("reconnaît la branche comme pilote",()=>expect(isDriverPilot({VERCEL_GIT_COMMIT_REF:"ux/pilote-gestion-reservation"})).toBe(true));
 it("refuse la production",()=>expect(()=>assertDriverPilotConfig({VERCEL_GIT_COMMIT_REF:"ux/pilote-gestion-reservation",VERCEL_ENV:"production"})).toThrow("VERCEL_ENV"));
});
