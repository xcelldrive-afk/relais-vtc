import { nextSteps, type RideStep } from "./progress";

/** Écran de conduite : une seule action principale à chaque étape. */
export const DRIVING_STATUSES = ["accepted", "en_route", "arrived", "on_board"] as const;
export const canDrive = (status: string): boolean => (DRIVING_STATUSES as readonly string[]).includes(status);

const SCREENS: Record<string, { title: string; action: string }> = {
  accepted: { title: "Prêt à partir", action: "Je pars" },
  en_route: { title: "En route vers le client", action: "Je suis arrivé" },
  arrived: { title: "Tu es sur place", action: "Client à bord" },
  on_board: { title: "Client à bord", action: "Terminer la course" },
};

export function drivingScreen(status: string): { title: string; action: string; step: RideStep; toDropoff: boolean; slide: boolean } | null {
  const screen = SCREENS[status], step = nextSteps(status)[0];
  if (!screen || !step) return null;
  // Terminer crée les factures : un geste volontaire, pas un simple appui.
  return { ...screen, step, toDropoff: status === "on_board", slide: status === "on_board" };
}
