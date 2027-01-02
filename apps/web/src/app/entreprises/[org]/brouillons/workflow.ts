import { STATUS_LABELS } from "@/lib/booking-labels";

export type WorkflowInput = {
  approval_state: "draft" | "submitted" | "needs_changes" | "approved";
  archived: boolean; past: boolean; ops_sent: boolean; ops_seen: boolean;
  quote_amount: number | null; quote_expires: string | null; quote_expired: boolean | null;
  quote_response: "proceed" | "decline" | null;
  /** Statut de la vraie course, une fois créée par Relais VTC. */
  booking_status?: string | null;
};
export type WorkflowRole = "manager" | "booker";
export const businessDraftViews = {all:"Toutes",action:"À traiter",waiting:"En attente",history:"À reprendre / historique"} as const;
export type BusinessDraftView = keyof typeof businessDraftViews;
type Group = Exclude<BusinessDraftView,"all">;

export function parseBusinessDraftView(value: string | string[] | undefined): BusinessDraftView {
  return value === "action" || value === "waiting" || value === "history" ? value : "all";
}
export function parseBusinessDraftPage(value: string | string[] | undefined): number {
  return typeof value === "string" && /^\d{1,4}$/.test(value) ? Math.max(1,Number(value)) : 1;
}

// La décision est seulement une indication de parcours : les RPC restent seuls arbitres.
export function businessDraftWorkflow(row:WorkflowInput, role:WorkflowRole) {
  const manager = role === "manager";
  const edit = row.approval_state === "draft" || row.approval_state === "needs_changes";
  const active = !row.past && !row.archived;
  const returnForChanges = manager && row.approval_state === "submitted";
  const quotePresent = row.quote_amount !== null || row.quote_expires !== null || row.quote_expired !== null || row.quote_response !== null;
  const quoteIncomplete = quotePresent && (!row.ops_sent || row.quote_amount === null || !row.quote_expires || row.quote_expired === null);
  const submit = edit && active;
  const approve = returnForChanges && active;
  const send = manager && row.approval_state === "approved" && !row.ops_sent && active && !quoteIncomplete;
  const respond = manager && row.ops_sent && quotePresent && !quoteIncomplete && active && row.quote_expired === false && row.quote_response === null;
  let group:Group = "waiting";
  let label = row.approval_state === "draft" ? "Brouillon" : row.approval_state === "needs_changes" ? "À corriger" : row.approval_state === "submitted" ? "À valider" : "Validé en interne";
  if (row.ops_sent) label = row.ops_seen ? "Vue par Relais VTC" : "Transmise à Relais VTC";
  if (manager && quotePresent && !quoteIncomplete) {
    label = row.quote_response === "proceed" ? "Poursuite demandée" : row.quote_response === "decline" ? "Devis décliné" : row.quote_expired ? "Devis expiré" : "Devis à décider";
  }
  if (row.booking_status) {
    group = ["completed","cancelled","no_show"].includes(row.booking_status) ? "history" : "waiting";
    label = `Course ${(STATUS_LABELS[row.booking_status] ?? "créée").toLowerCase()}`;
  }
  else if (quoteIncomplete) { group = "history"; label = "Devis à vérifier"; }
  else if (!active || row.quote_response === "decline" || (row.quote_expired && row.quote_response === null)) group = "history";
  else if (submit || approve || send || respond) group = "action";
  return { group,label,edit,submit,approve,returnForChanges,send,respond };
}

export function paginateBusinessDrafts<T extends WorkflowInput & {id:string;date:string}>(rows:readonly T[],role:WorkflowRole,view:BusinessDraftView,page:number,pageSize=20) {
  const items = rows.map(row=>({row,workflow:businessDraftWorkflow(row,role)}));
  const counts = {all:items.length,action:0,waiting:0,history:0};
  for (const item of items) counts[item.workflow.group]++;
  const rank:Record<Group,number>={action:0,waiting:1,history:2};
  const filtered = items.filter(item=>view==="all" || item.workflow.group===view)
    .sort((a,b)=>rank[a.workflow.group]-rank[b.workflow.group] ||
      (a.workflow.group==="history" ? b.row.date.localeCompare(a.row.date) : a.row.date.localeCompare(b.row.date)) ||
      a.row.id.localeCompare(b.row.id));
  const maxPage=Math.max(1,Math.ceil(filtered.length/pageSize));
  const currentPage=Math.min(Math.max(1,page),maxPage);
  return {counts,page:currentPage,maxPage,items:filtered.slice((currentPage-1)*pageSize,currentPage*pageSize)};
}

/** Seuls les champs réutilisables du trajet sont transmis à un nouveau brouillon. */
export type BusinessRepeatTemplate = {
  center_id:string; pickup:string; dropoff:string; passengers:number;
};
type RepeatSource = BusinessRepeatTemplate & {id:string;booking_status?:string|null;archived:boolean};
export function prepareBusinessRepeat(
  authorizedRows:readonly RepeatSource[],
  activeCenters:readonly {id:string}[],
  source:unknown,
  direction:unknown,
):BusinessRepeatTemplate|null {
  if(typeof source!=="string"||(direction!=="aller"&&direction!=="retour")) return null;
  const matches=authorizedRows.filter(row=>row.id===source&&row.booking_status==="completed");
  if(matches.length!==1) return null;
  const row=matches[0];
  return {
    center_id:!row.archived&&activeCenters.some(center=>center.id===row.center_id)?row.center_id:"",
    pickup:direction==="retour"?row.dropoff:row.pickup,
    dropoff:direction==="retour"?row.pickup:row.dropoff,
    passengers:row.passengers,
  };
}
