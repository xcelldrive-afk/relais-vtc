import {expect,it,vi} from "vitest";
import {fetchIgnRoute} from "./ign-route";
const from={lon:-1.5418,lat:47.2173},to={lon:-1.6078,lat:47.1532};
const good={resource:"bdtopo-osrm",profile:"car",optimization:"fastest",distance:17206.5,duration:2070.3,distanceUnit:"meter",timeUnit:"second"};
it("calcul routier IGN, unités explicites et requête POST sans coordonnées dans l’URL",async()=>{
 const fetcher=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(good),{status:200}));
 expect(await fetchIgnRoute(from,to,fetcher)).toEqual({distanceM:17207,durationS:2071,source:"ign"});
 const [url,options]=fetcher.mock.calls[0]!;
 expect(url).toBe("https://data.geopf.fr/navigation/itineraire");
 expect(options).toMatchObject({method:"POST",redirect:"error",cache:"no-store"});
 expect(JSON.parse(String(options?.body))).toEqual({resource:"bdtopo-osrm",start:"-1.5418,47.2173",end:"-1.6078,47.1532",profile:"car",optimization:"fastest",distanceUnit:"meter",timeUnit:"second",getSteps:false,getBbox:false,crs:"EPSG:4326"});
});
it.each([{distanceUnit:"kilometer"},{timeUnit:"hour"},{distance:-1},{duration:null},{resource:"unknown"}])("refuse une réponse incohérente (%j)",async patch=>{
 await expect(fetchIgnRoute(from,to,vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({...good,...patch}),{status:200})))).rejects.toThrow("Réponse IGN invalide");
});
it("n’invente aucun itinéraire sur erreur ou quota",async()=>{
 await expect(fetchIgnRoute(from,to,vi.fn<typeof fetch>().mockResolvedValue(new Response("{}",{status:429})))).rejects.toThrow("IGN indisponible");
});
