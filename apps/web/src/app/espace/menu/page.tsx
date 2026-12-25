import type { Metadata } from "next";
import { connection } from "next/server";
import { WorkspaceMenu } from "@/components/workspace-menu";
import { btn } from "@/components/ui";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { DRIVER_TOOL_GROUPS } from "@/lib/pilot-workspace-tools";
import { signOutAction } from "../actions";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuPage() {
  await connection();
  await driverIdOrRedirect();
  return <WorkspaceMenu title="Menu" groups={DRIVER_TOOL_GROUPS} footer={<form action={signOutAction}><button type="submit" className={btn.secondary}>Me déconnecter</button></form>} />;
}
