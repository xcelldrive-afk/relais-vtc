import {describe,expect,it} from "vitest";
import {readNetworkLinkFilter} from "./admin-network-link-state";
describe("filtre rattachement métier",()=>{
 it.each(["linked","unlinked","not_applicable"])("accepte uniquement l’état exact %s",v=>expect(readNetworkLinkFilter(v)).toBe(v));
 it.each([undefined,null,"","connected","constructor","__proto__",["linked"],1])("retombe sur tous pour la saisie invalide %o",v=>expect(readNetworkLinkFilter(v)).toBe(""));
});
