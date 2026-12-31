import {afterEach,beforeEach,expect,it,vi} from "vitest";
vi.mock("server-only",()=>({}));
import {createGpsToken,readGpsToken} from "./gps-token";
import {createPositionToken,readPositionToken} from "./position-token";
const D="11111111-1111-1111-1111-111111111111",S="22222222-2222-2222-2222-222222222222",B="33333333-3333-3333-3333-333333333333";
beforeEach(()=>vi.stubEnv("NEON_AUTH_COOKIE_SECRET","x".repeat(40)));afterEach(()=>vi.unstubAllEnvs());
it("lie uniquement le chauffeur et sa session de disponibilité",()=>{expect(readGpsToken(createGpsToken(D,S)!)).toEqual({driverId:D,sessionId:S});});
it("expire à huit heures, distinct du suivi passager",()=>{const t=createGpsToken(D,S,0)!;expect(readGpsToken(t,8*3600000-1)).not.toBeNull();expect(readGpsToken(t,8*3600000)).toBeNull();expect(readPositionToken(t,1)).toBeNull();expect(readGpsToken(createPositionToken(D,B,S)!)).toBeNull();});
it("refuse l'altération et un secret manquant",()=>{const t=createGpsToken(D,S)!;expect(readGpsToken(t+".x")).toBeNull();expect(readGpsToken("a.b")).toBeNull();vi.stubEnv("NEON_AUTH_COOKIE_SECRET","");expect(createGpsToken(D,S)).toBeNull();expect(readGpsToken(t)).toBeNull();});
