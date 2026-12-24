import {expect,it} from "vitest";
import {isDriverPilot} from "./pilot-config";
import {readFileSync} from "node:fs";
it("garde le lot préparation 0078–0079 hors publication automatique",()=>{
 expect(isDriverPilot({VERCEL_GIT_COMMIT_REF:"ops/pilote-preparation-0078-0079"})).toBe(true);
 const c=JSON.parse(readFileSync(new URL("../../vercel.json",import.meta.url),"utf8"));
 expect(c.git.deploymentEnabled["ops/pilote-preparation-0078-0079"]).toBe(false);
 expect(c.git.deploymentEnabled["release/pilote-chauffeurs-v1"]).toBe(false);
});
