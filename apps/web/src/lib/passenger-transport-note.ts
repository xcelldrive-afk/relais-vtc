import {formatTransportReference,parseTransportQuery} from "./transport-reference";
type Fields={pilot:boolean;flight:string;train:string;arrivalDate:string;location:string;departureDate:string;message:string};
/** Aucun appel fournisseur : les précisions du billet sont seulement conservées dans le message existant. */
export function passengerTransportNote(f:Fields):{message:string}|{error:string}{
 const flight=f.flight.slice(0,20),rawTrain=f.pilot?f.train.trim():"";
 const train=/^\d{1,6}$/.test(rawTrain)?rawTrain:"";
 let prefix=flight?`Vol : ${flight}`:train?`Train : ${train}`:"";
 if(f.pilot&&(f.arrivalDate||f.location||f.departureDate)){
  if((!!flight===!!train)||(!flight&&!train))return {error:"Indiquez un seul numéro de vol ou de train avec les précisions du billet."};
  const query=parseTransportQuery({kind:flight?"flight":"train",number:flight||train,date:f.arrivalDate,location:f.location,...(f.departureDate?{departureDate:f.departureDate}:{})});
  if(!query)return {error:"Vérifiez le numéro, la date et le lieu d’arrivée, ou laissez les précisions du billet vides."};
  prefix=formatTransportReference(query);
 }
 const message=[prefix,f.message].filter(Boolean).join(" · ");
 if(f.pilot&&message.length>500)return {error:"Le message et la référence de transport sont trop longs (500 caractères au plus)."};
 return {message};
}
