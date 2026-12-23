import {vehicleDocumentKinds,vehicleDocumentStates} from "@/lib/drivers/vehicle-document-kinds";
import type {VehicleDoc} from "@/lib/drivers/vehicle-documents";
export function VehicleDocCard({doc,download,children}:{doc:VehicleDoc;download:boolean;children?:React.ReactNode}){
 return <li className="grid min-w-0 gap-2 rounded-xl border border-line bg-surface p-3">
  <div className="flex flex-wrap items-start justify-between gap-2"><p className="font-semibold">{vehicleDocumentKinds[doc.kind]}</p><span className={`rounded-full px-3 py-1 text-xs font-bold ${doc.status==="uploading"||doc.status==="rejected"?"bg-accent-soft text-ink":"bg-sunken text-muted"}`}>{vehicleDocumentStates[doc.status]}</span></div>
  <p className="text-xs text-muted">{doc.expiresOn?`Fin de validité déclarée : ${doc.expiresOn.split("-").reverse().join("/")}`:"Fin de validité non renseignée"} · {Math.ceil(doc.bytes/1024)} Ko</p>
  {doc.status!=="uploading"&&doc.isCurrent===false&&<p className="text-xs text-muted">Version historique · remplacée par une pièce plus récente.</p>}
  {doc.reviewedAt&&<p className="text-xs text-muted">Décision administrative du {new Intl.DateTimeFormat("fr-FR",{timeZone:"Europe/Paris",dateStyle:"short"}).format(doc.reviewedAt)}</p>}
  {doc.reviewNote&&<p className="break-words rounded-lg bg-raised p-2 text-sm">Motif : {doc.reviewNote}</p>}
  {doc.status==="uploading"?<p className="text-sm text-muted">Envoi non confirmé : reprendre avec le même fichier et la même date.</p>:download&&<a href={`/api/vehicules/pieces/${doc.id}`} className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">Télécharger la pièce</a>}
  {children}
 </li>;
}
