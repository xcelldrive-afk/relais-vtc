import {PassengerNavigation} from "@/components/passenger-navigation";
export default function PassengerLayout({children}:{children:React.ReactNode}){
 return <div className="pb-24 sm:pb-0">{children}<PassengerNavigation/></div>;
}
