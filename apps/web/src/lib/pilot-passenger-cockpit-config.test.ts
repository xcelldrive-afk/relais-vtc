import {describe,expect,it} from "vitest";
import {assertDriverPilotConfig,isDriverPilot} from "./pilot-config";
describe("branche du cockpit passager",()=>{
  it("reconnaît la branche de développement comme pilote",()=>{
    expect(isDriverPilot({VERCEL_GIT_COMMIT_REF:"ux/pilote-cockpit-passager"})).toBe(true);
  });
  it("refuse un déploiement production de ce lot",()=>{
    expect(()=>assertDriverPilotConfig({VERCEL_GIT_COMMIT_REF:"ux/pilote-cockpit-passager",VERCEL_ENV:"production"})).toThrow("VERCEL_ENV");
  });
});
