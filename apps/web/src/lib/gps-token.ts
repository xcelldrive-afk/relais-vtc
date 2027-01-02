import "server-only";
import {createHmac,timingSafeEqual} from "node:crypto";
import {derivedKey} from "@/lib/derived-secret";
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const LIFE=8*3600_000;
const sign=(body:string)=>{const key=derivedKey("driver-availability-gps-v1");return key&&createHmac("sha256",key).update(body).digest();};
export function createGpsToken(driverId:string,sessionId:string,now=Date.now()):string|null{
 if(!UUID.test(driverId)||!UUID.test(sessionId))return null;
 const body=Buffer.from(JSON.stringify([driverId,sessionId,now+LIFE])).toString("base64url"),mac=sign(body);
 return mac&&body+"."+mac.toString("base64url");
}
export function readGpsToken(token:string,now=Date.now()):{driverId:string;sessionId:string}|null{
 if(token.length>600)return null;
 const [body,mac,extra]=token.split(".");if(!body||!mac||extra!==undefined)return null;
 const expected=sign(body),actual=Buffer.from(mac,"base64url");if(!expected||actual.length!==expected.length||!timingSafeEqual(expected,actual))return null;
 try{const [driverId,sessionId,expiry]=JSON.parse(Buffer.from(body,"base64url").toString()) as [string,string,number];return UUID.test(driverId)&&UUID.test(sessionId)&&Number.isSafeInteger(expiry)&&expiry>now?{driverId,sessionId}:null;}catch{return null;}
}
