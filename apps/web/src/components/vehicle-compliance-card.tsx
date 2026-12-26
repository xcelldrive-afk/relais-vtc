import {vehicleDocumentKinds,vehicleComplianceLabels,type VehicleCompliance,type VehicleDocumentKind} from "@/lib/drivers/vehicle-document-kinds";
export function VehicleComplianceCard({vehicle}:{vehicle:VehicleCompliance}){
 const states=Object.values(vehicle.states),complete=states.every(s=>s==="approved"||s==="expiring");
 return <div className="grid gap-3 rounded-xl border border-line bg-surface p-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-display text-lg font-bold">État documentaire</h3><span className={`rounded-full px-3 py-1 text-xs font-bold ${complete?"bg-brand-soft text-brand":"bg-accent-soft text-ink"}`}>{complete?"Dossier documentaire complet":"Dossier à compléter ou vérifier"}</span></div>
 <div className="grid gap-2 sm:grid-cols-3">{(Object.keys(vehicleDocumentKinds) as VehicleDocumentKind[]).map(k=><div key={k} className="min-w-0 rounded-lg bg-raised p-3"><p className="text-xs font-semibold text-muted">{vehicleDocumentKinds[k]}</p><p className="mt-1 text-sm font-bold">{vehicleComplianceLabels[vehicle.states[k]]}</p></div>)}</div>
 <p className="text-xs text-muted">Synthèse interne des dernières pièces déposées, distincte de l’autorisation d’exercer et de la disponibilité du véhicule.</p>
 </div>;
}
