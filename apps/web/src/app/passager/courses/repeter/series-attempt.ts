export type SeriesSelection={at:string;cents:number};
export type SeriesAttempt={id:string;key:string;rides:SeriesSelection[]};
export function prepareSeriesAttempt(_previous:SeriesAttempt|null,_rides:SeriesSelection[],_uncertain:boolean,_makeId:()=>string):SeriesAttempt|null{return null;}
export function seriesNeedsVerification(_previouslyUncertain:boolean,_result:{href?:string;uncertain?:boolean}):boolean{return false;}
