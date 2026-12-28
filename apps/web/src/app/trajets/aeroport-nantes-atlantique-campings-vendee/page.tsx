import { WestTransferLanding, westTransferMetadata } from "@/components/west-transfer-landing";
export const dynamic = "force-dynamic";
export const metadata = westTransferMetadata("campings-vendee");
export default function Page(){return <WestTransferLanding route="campings-vendee"/>;}
