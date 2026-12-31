import type {Metadata} from "next";
import {connection} from "next/server";
import {adminIdOrNotFound} from "@/lib/admin-guard";
import {sqlOwner} from "@/lib/db";
import {Back} from "@/components/ui";
import {qaReadiness} from "@/lib/orders/qa-dispatch";
import {formatParis} from "@relais/shared";
export const metadata:Metadata={title:"Tests de dispatch GPS",robots:{index:false,follow:false}};
export default async function GpsTestsDashboard(){
 await connection();await adminIdOrNotFound();
 const readiness=qaReadiness(process.env,Date.now());
 const state={
  missing:{label:"Campagne non configurée",detail:"Créneau autorisé et liste de testeurs requis."},
  invalid:{label:"Configuration incomplète ou invalide",detail:"Vérifie le créneau, la liste des comptes et la clé technique avant tout lancement."},
  scheduled:{label:"Campagne programmée",detail:"Aucune proposition ne peut être envoyée avant le début du créneau."},
  open:{label:"Fenêtre de test ouverte",detail:"La configuration autorise les exercices, mais ne confirme ni le GPS ni la sonnerie."},
  closed:{label:"Créneau terminé",detail:"Aucune nouvelle proposition ne peut être envoyée."}
 }[readiness.status];
 const rows=await sqlOwner()`SELECT r.slot,r.pickup,r.dropoff,r.created_at,r.offers,r.devices,r.accepted_push,count(o.answer) AS answers,count(o.answer) FILTER(WHERE o.answer='accepted') AS accepted FROM app.gps_test_runs r LEFT JOIN app.gps_test_offers o ON o.slot=r.slot GROUP BY r.slot ORDER BY r.slot DESC LIMIT 96`.catch(()=>null) as {slot:string;pickup:string;dropoff:string;created_at:string;offers:number;devices:number;accepted_push:number|null;answers:string;accepted:string}[]|null;
 return <main className="mx-auto grid max-w-3xl gap-5 px-5 py-8">
  <Back href="/admin/dispatch">Simulation de dispatch</Back><h1 className="text-3xl font-bold">Exercices GPS · Nantes</h1>
  <div className="rounded-2xl border border-line bg-raised p-4"><p className="font-bold">{state.label}</p><p className="mt-1 text-sm text-muted">{state.detail}</p>{readiness.from!==null&&readiness.until!==null&&<dl className="my-3 grid gap-2 rounded-xl border border-line p-3 text-sm sm:grid-cols-2"><div><dt className="text-muted">Début (heure de Paris)</dt><dd className="font-semibold">{formatParis(new Date(readiness.from))}</dd></div><div><dt className="text-muted">Fin (heure de Paris)</dt><dd className="font-semibold">{formatParis(new Date(readiness.until))}</dd></div><div><dt className="text-muted">Comptes autorisés</dt><dd className="font-semibold">{readiness.driverCount}</dd></div><div><dt className="text-muted">Disponibilité réelle</dt><dd className="font-semibold">À confirmer par GPS et agenda</dd></div></dl>}<p className="text-muted">Maximum une proposition fictive par quart d’heure, jusqu’à trois chauffeurs autorisés dont le GPS est récent et l’agenda compatible. Aucun paiement ni réservation réelle.</p><p className="text-sm text-muted">« Expo accepté » signifie accepté par le prestataire de notification, pas la preuve que le téléphone a sonné.</p></div>
  {rows===null?<p>Module non encore installé.</p>:rows.length===0?<p>Aucun exercice enregistré.</p>:<ul className="grid gap-3">{rows.map(r=><li key={r.slot} className="rounded-2xl border border-line bg-raised p-4"><p className="font-bold">{r.pickup} → {r.dropoff}</p><p className="text-sm text-muted">{formatParis(new Date(r.created_at))}</p><p>{r.offers} chauffeurs · {r.devices} appareils · Expo accepté : {r.accepted_push??"non confirmé"}</p><p>{Number(r.answers)} réponses · {Number(r.accepted)} acceptations</p></li>)}</ul>}
 </main>;
}
