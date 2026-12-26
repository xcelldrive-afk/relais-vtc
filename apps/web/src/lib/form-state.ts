/** `gone` : l'objet du formulaire n'existe plus, inutile de proposer de réessayer. */
export type FormState = { error?: string; info?: string; gone?: boolean } | null;

export const field = (form: FormData, name: string) => {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
};
