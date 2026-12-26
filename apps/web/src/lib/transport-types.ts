export type TransportKind = "flight" | "train";
export type TransportQuery = {kind:TransportKind;number:string;date:string;location:string;departureDate?:string};
export type TransportProvider = "airlabs" | "flightbyte" | "sncf" | "sncf-open-data";
export type TransportResult =
 | {status:"found";provider:TransportProvider;scheduled:string;estimated:string|null;actual:string|null;quality:"scheduled"|"realtime";transportStatus:string|null}
 | {status:"disabled"|"invalid"|"not_found"|"ambiguous"|"unavailable"|"quota";provider:TransportProvider};

export type TransportLookupReceipt=TransportResult & {checkedAt?:string};

export const TRANSPORT_LOCATIONS = {
 flight:[["NTE","Nantes Atlantique"],["BES","Brest Bretagne"],["TUF","Tours Val de Loire"],["RNS","Rennes Bretagne"],["CDG","Paris Charles de Gaulle"],["ORY","Paris Orly"],["LRH","La Rochelle"]],
 train:[["87481002","Nantes"],["87474007","Brest"],["87571000","Tours"],["87571240","Saint-Pierre-des-Corps"],["87471003","Rennes"],["87484006","Angers Saint-Laud"],["87486019","La Roche-sur-Yon"],["87391003","Paris Montparnasse"]],
} as const;

