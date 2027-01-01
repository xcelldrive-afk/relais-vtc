import type { RidePlatform } from "@relais/shared";

export type PlatformRevenueTotals = { completed:number; open:number; cancelled:number; noShow:number; missingAmount:number; netCents:number|null };
export type PlatformRevenueRow = PlatformRevenueTotals & { platform:RidePlatform };
export type PlatformRevenueReport = { month:string; rows:PlatformRevenueRow[]; totals:PlatformRevenueTotals };

export function parsePlatformRevenueMonth(_value:unknown,_now:Date=new Date()):string|null {return null;}
export async function readPlatformRevenue(_driverId:string,_month:string,_now:Date=new Date()):Promise<PlatformRevenueReport>{throw Error("Non implémenté");}
export function buildPlatformRevenueCsv(_report:PlatformRevenueReport):string{return "";}
