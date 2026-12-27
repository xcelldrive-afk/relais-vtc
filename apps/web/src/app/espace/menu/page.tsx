import type { Metadata } from "next";
import { connection } from "next/server";
import { WorkspaceMenu } from "@/components/workspace-menu";
import { SpaceSwitch } from "@/components/space-switch";
import { btn, SearchForm } from "@/components/ui";
import { hasFullApp } from "@/lib/pilot-config";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { DRIVER_TOOL_GROUPS } from "@/lib/pilot-workspace-tools";
import { signOutAction } from "../actions";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuPage() {
  await connection();
  await driverIdOrRedirect();
  return <WorkspaceMenu title="Menu" groups={DRIVER_TOOL_GROUPS} search={hasFullApp(process.env) && <SearchForm id="q" action="/espace/recherche" label="Rechercher partout" placeholder="Course, client, facture…" defaultValue="" />} footer={<div className="flex flex-wrap items-center gap-x-6 gap-y-2"><form action={signOutAction}><button type="submit" className={btn.secondary}>Me déconnecter</button></form><SpaceSwitch label="Réserver comme client" /></div>} />;
}
