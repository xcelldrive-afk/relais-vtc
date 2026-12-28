import { AirportTransferLanding, transferMetadata } from "@/components/airport-transfer-landing";
export const revalidate = 300;
export const metadata = transferMetadata("airports");
export default function Page() { return <AirportTransferLanding mode="airports" />; }
