import { parisLocalToUtc } from "@relais/shared";
import { MAX_RIDES } from "@/lib/repeat-dates";
export type SeriesSelection={at:string;cents:number};
export type SeriesAttempt={id:string;key:string;rides:SeriesSelection[]};
/** Un envoi incertain reste figé. Ne jamais fabriquer une autre clé pour une liste modifiée. */
export function prepareSeriesAttempt(previous:SeriesAttempt|null,rides:SeriesSelection[],uncertain:boolean,makeId:()=>string):SeriesAttempt|null{
 if(!Array.isArray(rides)||rides.length===0||rides.length>MAX_RIDES)return null;
 if(rides.some(r=>!r||typeof r.at!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(r.at)||!parisLocalToUtc(r.at)||!Number.isSafeInteger(r.cents)||r.cents<=0))return null;
 const copy=rides.map(({at,cents})=>({at,cents})).sort((a,b)=>a.at.localeCompare(b.at));
 if(new Set(copy.map(r=>r.at)).size!==copy.length)return null;
 const key=JSON.stringify(copy);
 if(previous?.key===key)return previous;
 if(uncertain)return null;
 return {id:makeId(),key,rides:copy};
}
export function seriesNeedsVerification(previouslyUncertain:boolean,result:{href?:string;uncertain?:boolean}):boolean{
 return !result.href&&(previouslyUncertain||result.uncertain===true);
}
