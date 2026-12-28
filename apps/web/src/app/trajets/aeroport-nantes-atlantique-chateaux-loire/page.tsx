import { WestTransferLanding, westTransferMetadata } from "@/components/west-transfer-landing";
export const dynamic = "force-dynamic";
export const metadata = westTransferMetadata("chateaux-loire");
export default function Page(){return <WestTransferLanding route="chateaux-loire"/>;}
