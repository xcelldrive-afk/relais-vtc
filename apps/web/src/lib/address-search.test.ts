import {expect,it} from "vitest";
import {byDistance,distanceMeters,validPoint} from "./address-search";
it("tri stable, distances inconnues en dernier",()=>{
 const near={label:"proche",distanceMeters:1}, far={label:"loin",distanceMeters:2}, unknown={label:"inconnu"};
 expect(byDistance<{label:string;distanceMeters?:number}>([far,unknown,near])).toEqual([near,far,unknown]);
 expect(byDistance<{label:string;distanceMeters?:number}>([{label:"a"},{label:"b"}])).toEqual([{label:"a"},{label:"b"}]);
});
it("distance en mètres et positions non numériques rejetées",()=>{
 expect(distanceMeters({lat:47,lon:-1},{lat:47,lon:-1})).toBe(0);
 expect(distanceMeters({lat:47,lon:-1},{lat:47.01,lon:-1})).toBeCloseTo(1112,-1);
 expect(validPoint({lat:"47",lon:-1})).toBe(false);
 expect(validPoint({lat:91,lon:0})).toBe(false);
});
