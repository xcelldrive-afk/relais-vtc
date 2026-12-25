"use client";

import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/form-state";

/**
 * React vide un formulaire après chaque envoi, même refusé : cases, listes et textes repartent à zéro.
 * À poser sur un formulaire qui change de page quand l'envoi réussit : `<form {...keepInput}>`.
 */
const stopReset = (e: Event) => e.preventDefault();
// Écouteur natif : React coupe ses propres événements (onReset) pendant cette remise à zéro.
export const keepInput = {
  ref: (form: HTMLFormElement | null) => {
    form?.addEventListener("reset", stopReset);
    return () => form?.removeEventListener("reset", stopReset);
  },
};

type FieldProps = {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  disabled?: boolean;
  defaultValue?: string;
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  hint?: string;
  inputMode?: "text" | "numeric" | "email" | "tel";
  minLength?: number;
  maxLength?: number;
};

export function Field({ label, name, hint, ...rest }: FieldProps) {
  const hintId = hint ? `${name}-aide` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={name}
        name={name}
        aria-describedby={hintId}
        className="min-h-12 rounded-xl border border-line bg-raised px-3 text-base text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
        {...rest}
      />
      {hint && (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({ children, pending: label }: { children: React.ReactNode; pending: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-12 rounded-xl bg-brand px-4 text-base font-semibold text-brand-ink hover:opacity-90 disabled:opacity-60"
    >
      {pending ? label : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (state?.error)
    return (
      <p role="alert" className="rounded-xl bg-accent-soft px-3 py-2 text-sm text-ink">
        {state.error}
      </p>
    );
  if (state?.info)
    return (
      <p role="status" className="rounded-xl bg-brand-soft px-3 py-2 text-sm text-ink">
        {state.info}
      </p>
    );
  return null;
}

export function AuthCard({ title, intro, children }: { title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-7 px-5 py-8 sm:py-14">
      <div className="flex flex-col gap-2">
        <h1 className="text-[2.25rem] leading-tight">{title}</h1>
        {intro && <p className="text-muted">{intro}</p>}
      </div>
      <div>{children}</div>
    </main>
  );
}
