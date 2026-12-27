/**
 * React vide un formulaire après chaque envoi, même refusé. Au moment où il le fait, le message est déjà à l'écran :
 * s'il y a une erreur dans le formulaire, on garde la saisie ; après un succès, le formulaire repart à zéro comme avant.
 * Une liste ou une case pilotée par React se décale aussi après un succès : lui ajouter `keepInput` (components/form).
 */
export function keepRefusedInput(event: Pick<Event, "target" | "preventDefault">): void {
  const form = event.target as { querySelector?: (selector: string) => unknown } | null;
  if (form?.querySelector?.('[role="alert"]')) event.preventDefault();
}
