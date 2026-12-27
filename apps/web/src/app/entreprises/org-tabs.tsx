import { Tabs } from "@/components/ui";

/** Les pages d'une société, toujours au même endroit. Le relevé montre des prix : référents seulement. */
export function OrgTabs({ org, manager, current }: { org: string; manager: boolean; current: "brouillons" | "releve" | "centres-de-couts" }) {
  const items = [["brouillons", "Déplacements"], ...(manager ? [["releve", "Relevé"]] : []), ["centres-de-couts", "Centres de coûts"]] as const;
  return <Tabs label="Espace de la société" items={items.map(([path, name]) => ({ href: `/entreprises/${org}/${path}`, name: name!, active: path === current }))} />;
}
