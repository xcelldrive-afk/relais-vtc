import { redirect } from "next/navigation";

/** Ancien écran : la capacité se règle sur la fiche du véhicule. */
export default function LuggagePage() {
  redirect("/espace/profil/vehicules");
}
