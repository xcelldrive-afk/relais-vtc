import {expect,it} from "vitest";
import {bookingContactPrefill} from "./booking-contact";
it("préremplit seulement les coordonnées issues d'une identité vérifiée",()=>{
 expect(bookingContactPrefill({email:"client@example.test",phone:"+33612345678"}," Camille Test ")).toEqual({clientName:"Camille Test",email:"client@example.test",phone:"+33612345678"});
 expect(bookingContactPrefill({email:null,phone:"+33612345678"},"Camille")).toEqual({clientName:"Camille",email:"",phone:"+33612345678"});
 expect(bookingContactPrefill(null,"Guest")).toBeUndefined();
});
it("laisse à compléter les coordonnées malformées ou trop longues",()=>{
 expect(bookingContactPrefill({email:"a".repeat(121)+"@x.test",phone:"06 00 00 00 00"},"x")).toEqual({clientName:"",email:"",phone:""});
 expect(bookingContactPrefill({email:"client@example.test",phone:null},null)).toEqual({clientName:"",email:"client@example.test",phone:""});
});
