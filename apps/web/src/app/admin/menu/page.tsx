import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { WorkspaceMenu } from "@/components/workspace-menu";
import { SpaceSwitch } from "@/components/space-switch";
import { btn } from "@/components/ui";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { isDriverPilot } from "@/lib/pilot-config";
import { adminToolGroups } from "@/lib/pilot-workspace-tools";

export const metadata: Metadata = { title: "Menu", robots: { index: false } };

export default async function AdminMenuPage() {
  await connection();
  await adminIdOrNotFound();
  return <WorkspaceMenu title="Menu" groups={adminToolGroups(isDriverPilot(process.env))} footer={<div className="flex flex-wrap items-center gap-x-6 gap-y-2"><Link href="/espace" className={btn.secondary}>Espace chauffeur</Link><SpaceSwitch label="Changer d’espace" /></div>} />;
}
