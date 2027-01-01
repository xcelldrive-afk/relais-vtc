/** "Lié" signifie un dossier métier, jamais la disponibilité ou la connexion d'une plateforme. */
export const NETWORK_LINK_STATES={linked:"Avec rattachement métier",unlinked:"À rattacher",not_applicable:"Sans rattachement métier prévu"} as const;
export type NetworkLinkState=keyof typeof NETWORK_LINK_STATES;
export function readNetworkLinkFilter(value:unknown):NetworkLinkState|""{
 return typeof value==="string"&&Object.hasOwn(NETWORK_LINK_STATES,value)?value as NetworkLinkState:"";
}
