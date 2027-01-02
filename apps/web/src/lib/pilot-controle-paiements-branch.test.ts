import {expect,it} from "vitest";
import {isDriverPilot} from "./pilot-config";
import {readFileSync} from "node:fs";
it("garde le lot contrôle paiements hors publication automatique",()=>{
 expect(isDriverPilot({VERCEL_GIT_COMMIT_REF:"ux/pilote-controle-paiements"})).toBe(true);
 const c=JSON.parse(readFileSync(new URL("../../vercel.json",import.meta.url),"utf8"));
 expect(c.git.deploymentEnabled["ux/pilote-controle-paiements"]).toBe(false);
 expect(c.git.deploymentEnabled["release/pilote-chauffeurs-v1"]).toBe(false);
});
