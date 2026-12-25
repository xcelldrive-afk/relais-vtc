import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { WorkspaceMenu } from "@/components/workspace-menu";
import { btn } from "@/components/ui";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { isDriverPilot } from "@/lib/pilot-config";
import { adminToolGroups } from "@/lib/pilot-workspace-tools";

export const metadata: Metadata = { title: "Menu", robots: { index: false } };

export default async function AdminMenuPage() {
  await connection();
  await adminIdOrNotFound();
  return <WorkspaceMenu title="Menu" groups={adminToolGroups(isDriverPilot(process.env))} footer={<Link href="/espace" className={btn.secondary}>Espace chauffeur</Link>} />;
}
