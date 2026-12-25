import { isMistralIntakeAvailable } from "@/lib/intake/extract-mistral";
import { isDriverPilot } from "@/lib/pilot-config";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { PlatformRideForm } from "./platform-ride-form";

export const metadata: Metadata = { title: "Course d'une plateforme" };

async function Content() {
  await connection();
  await driverIdOrRedirect();
  return <PlatformRideForm reader={isMistralIntakeAvailable(process.env) ? "mistral" : "anthropic"} transportPilot={isDriverPilot(process.env)} />;
}

export default function PlatformRidePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Course d&apos;une plateforme</h1>
      <p className="text-muted">
        Une course reçue de ton compte Booking.com Taxi, Transferz, Welcome Pickups ou d&apos;une autre plateforme. Elle entre dans ton agenda
        et tes chiffres, et tu peux la confier à un collègue si ton contrat avec la plateforme le permet.
      </p>
      <Suspense fallback={<RelaisLoader />}>
        <Content />
      </Suspense>
    </main>
  );
}
