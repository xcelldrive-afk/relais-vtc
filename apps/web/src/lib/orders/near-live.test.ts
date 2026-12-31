import { describe, expect, it } from "vitest";
import * as near from "./near";
type Fix = { slug:string; lat:number; lon:number; accuracy:number; recordedAt:number; available:boolean };
const api=near as unknown as {rankLive:(pickup:{lat:number;lon:number},fixes:Fix[],maxKm:number,now:number)=>{slug:string;km:number}[]};
const now=Date.parse("2026-12-31T12:00:00Z");
const base={lat:47.2173,lon:-1.5421,accuracy:10,recordedAt:now-5000,available:true};
const pickup={lat:47.2173,lon:-1.5421};
describe("GPS disponible",()=>{
  it("classe les points actuels par distance réelle à vol d'oiseau, sans arrondir avant le tri",()=>{
    expect(typeof api.rankLive).toBe("function");
    expect(api.rankLive(pickup,[{...base,slug:"a-loin",lat:47.2189},{...base,slug:"z-pres",lat:47.2175}],5,now).map(x=>x.slug)).toEqual(["z-pres","a-loin"]);
  });
  it("écarte toute position absente, périmée, imprécise ou hors disponibilité",()=>{
    expect(typeof api.rankLive).toBe("function");
    expect(api.rankLive(pickup,[{...base,slug:"ok"},{...base,slug:"ancien",recordedAt:now-60001},{...base,slug:"futur",recordedAt:now+1},{...base,slug:"imprecis",accuracy:151},{...base,slug:"negatif",accuracy:-1},{...base,slug:"off",available:false},{...base,slug:"invalide",lat:NaN},{...base,slug:"loin",lat:48}],10,now).map(x=>x.slug)).toEqual(["ok"]);
  });
  it("ne transforme pas une position de ville en GPS et ignore les coordonnées invalides",()=>{
    expect(typeof api.rankLive).toBe("function");
    expect(api.rankLive(pickup,[],20,now)).toEqual([]);
    expect(api.rankLive({lat:Infinity,lon:0},[{...base,slug:"ok"}],20,now)).toEqual([]);
  });
  it("respecte le rayon avant arrondi",()=>{
    expect(typeof api.rankLive).toBe("function");
    expect(api.rankLive(pickup,[{...base,slug:"hors",lat:47.2217}],0.4,now)).toEqual([]);
  });
});