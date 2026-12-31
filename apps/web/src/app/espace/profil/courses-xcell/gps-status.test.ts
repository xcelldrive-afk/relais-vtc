import {describe,expect,it} from "vitest";
import {gpsDisplayState,NATIVE_STATUS_SILENCE_MS} from "./gps-status";
describe("Confirmation périodique du GPS natif",()=>{
 it("dégrade un état actif ancien : il ne reste jamais vert à l'infini",()=>{expect(gpsDisplayState("on",true,1000,1000+NATIVE_STATUS_SILENCE_MS-1)).toBe("on");expect(gpsDisplayState("on",true,1000,1000+NATIVE_STATUS_SILENCE_MS)).toBe("unconfirmed");});
 it("à la reprise de l'écran demande une confirmation avant d'afficher l'état actif ou inactif",()=>{expect(gpsDisplayState("on",true,1000,2000,true)).toBe("unconfirmed");expect(gpsDisplayState("off",true,null,2000,true)).toBe("unconfirmed");});
 it("ni absence de signal ni horloge incohérente ne valent confirmation",()=>{expect(gpsDisplayState("starting",true,null,2000)).toBe("unconfirmed");expect(gpsDisplayState("on",true,3000,2000)).toBe("unconfirmed");expect(gpsDisplayState("on",true,NaN,2000)).toBe("unconfirmed");});
 it("ne masque jamais un arrêt ou une révocation incertaine",()=>{expect(gpsDisplayState("stop-error",true,null,2000,true)).toBe("stop-error");expect(gpsDisplayState("stopping",true,null,2000,true)).toBe("stopping");});
 it("préserve le comportement de la version web",()=>{expect(gpsDisplayState("on",false,null,90000)).toBe("on");expect(gpsDisplayState("off",false,null,0,true)).toBe("off");});
});
