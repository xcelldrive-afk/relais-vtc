import {expect,it} from "vitest";
import {isDriverPilot} from "./pilot-config";
import {readFileSync} from "node:fs";
it("maintient les deux branches sans publication automatique",()=>{
  expect(isDriverPilot({VERCEL_GIT_COMMIT_REF:"ux/pilote-justificatifs-passager"})).toBe(true);
  const config=JSON.parse(readFileSync(new URL("../../vercel.json",import.meta.url),"utf8"));
  expect(config.git.deploymentEnabled["ux/pilote-justificatifs-passager"]).toBe(false);
  expect(config.git.deploymentEnabled["release/pilote-chauffeurs-v1"]).toBe(false);
});
