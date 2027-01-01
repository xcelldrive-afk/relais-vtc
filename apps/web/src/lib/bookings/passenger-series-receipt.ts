export type SeriesReceipt={count:number};
export function isSeriesReceiptId(_value:unknown):_value is string{return false;}
export async function readPassengerSeriesReceipt(_userId:string,_seriesId:unknown):Promise<SeriesReceipt|null>{return null;}
