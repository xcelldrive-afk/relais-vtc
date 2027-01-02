import {describe,expect,it} from "vitest";
import {assertDriverPilotConfig,isDriverPilot} from "./pilot-config";
describe("branche du comparateur passager",()=>{
  it("identifie la branche comme pilote",()=>{
    expect(isDriverPilot({VERCEL_GIT_COMMIT_REF:"ux/pilote-comparateur-propositions"})).toBe(true);
  });
  it("refuse son déploiement production",()=>{
    expect(()=>assertDriverPilotConfig({VERCEL_GIT_COMMIT_REF:"ux/pilote-comparateur-propositions",VERCEL_ENV:"production"})).toThrow("VERCEL_ENV");
  });
});
