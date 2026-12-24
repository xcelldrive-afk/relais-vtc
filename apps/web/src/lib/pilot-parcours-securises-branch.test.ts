import {expect,it} from "vitest";
import {isDriverPilot} from "./pilot-config";
import {readFileSync} from "node:fs";
it("garde le lot parcours sécurisés hors publication automatique",()=>{
 expect(isDriverPilot({VERCEL_GIT_COMMIT_REF:"fix/pilote-parcours-securises"})).toBe(true);
 const c=JSON.parse(readFileSync(new URL("../../vercel.json",import.meta.url),"utf8"));
 expect(c.git.deploymentEnabled["fix/pilote-parcours-securises"]).toBe(false);
 expect(c.git.deploymentEnabled["release/pilote-chauffeurs-v1"]).toBe(false);
});
