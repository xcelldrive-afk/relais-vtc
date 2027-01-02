import {toParisLocal} from "@relais/shared";

export type PortfolioPeriod="tout"|"mois"|"precedent"|"annee";
export type PortfolioSort="ca"|"commissions"|"courses"|"nom";
export type PortfolioAccount="tout"|"rattaches"|"invites"|"crm";
export type PortfolioFilters={period:PortfolioPeriod;sort:PortfolioSort;account:PortfolioAccount};
export const DEFAULT_PORTFOLIO_FILTERS:PortfolioFilters={period:"tout",sort:"ca",account:"tout"};
export const PORTFOLIO_PERIOD_LABELS:Record<PortfolioPeriod,string>={tout:"Depuis le début",mois:"Ce mois-ci",precedent:"Mois précédent",annee:"Cette année"};
export function parsePortfolioFilters(v:{periode?:unknown;tri?:unknown;compte?:unknown}):PortfolioFilters{
 return {
  period:v.periode==="mois"||v.periode==="precedent"||v.periode==="annee"?v.periode:"tout",
  sort:v.tri==="commissions"||v.tri==="courses"||v.tri==="nom"?v.tri:"ca",
  account:v.compte==="rattaches"||v.compte==="invites"||v.compte==="crm"?v.compte:"tout",
 };
}
/** Bornes locales de calendrier, interprétées ensuite dans Europe/Paris par PostgreSQL. */
export function portfolioBounds(filters:PortfolioFilters,now:Date=new Date()):{from:string|null;until:string|null}{
 if(filters.period==="tout")return {from:null,until:null};
 const [y,m]=toParisLocal(now).slice(0,7).split("-").map(Number) as [number,number];
 const day=(month:number)=>new Date(Date.UTC(y,month,1)).toISOString().slice(0,10);
 if(filters.period==="annee")return {from:day(0),until:day(12)};
 const month=m-1-(filters.period==="precedent"?1:0);
 return {from:day(month),until:day(month+1)};
}
export function portfolioHref(q:string,page:number,filters:PortfolioFilters=DEFAULT_PORTFOLIO_FILTERS){
 return "/espace/clients?"+new URLSearchParams({
  ...(q?{q}:{}),...(filters.period!=="tout"?{periode:filters.period}:{}),
  ...(filters.sort!=="ca"?{tri:filters.sort}:{}),...(filters.account!=="tout"?{compte:filters.account}:{}),page:String(page),
 }).toString();
}
