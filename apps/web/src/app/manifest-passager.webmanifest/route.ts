import type {MetadataRoute} from "next";
import {isDriverPilot} from "@/lib/pilot-config";
export const dynamic="force-dynamic";
export function GET(){
 if(!isDriverPilot(process.env))return new Response(null,{status:404});
 const manifest:MetadataRoute.Manifest={id:"/passager",name:"Relais VTC · Passager",short_name:"Relais VTC",description:"Votre chauffeur habituel, vos réservations et vos trajets.",lang:"fr",start_url:"/passager",scope:"/",display:"standalone",background_color:"#F4F3EF",theme_color:"#123e3c",icons:[{src:"/icon/192",sizes:"192x192",type:"image/png"},{src:"/icon/512",sizes:"512x512",type:"image/png"},{src:"/icon/maskable",sizes:"512x512",type:"image/png",purpose:"maskable"}],shortcuts:[{name:"Mon espace passager",url:"/passager"},{name:"Mes réservations",url:"/passager/courses"}]};
 return Response.json(manifest,{headers:{"Content-Type":"application/manifest+json","Cache-Control":"public, max-age=300","X-Robots-Tag":"noindex"}});
}
