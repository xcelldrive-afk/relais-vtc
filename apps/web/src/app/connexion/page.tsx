import type { Metadata } from "next";
import { AuthCard } from "@/components/form";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Connexion" };

export default function SignInPage() {
  return (
    <AuthCard title="Connexion" intro="Retrouve tes courses, tes clients et ton réseau.">
      <SignInForm />
    </AuthCard>
  );
}
