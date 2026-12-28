import { AirportTransferLanding, transferMetadata } from "@/components/airport-transfer-landing";
export const revalidate = 300;
export const metadata = transferMetadata("hotels");
export default function Page() { return <AirportTransferLanding mode="hotels" />; }
