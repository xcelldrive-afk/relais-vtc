import {describe,expect,it} from "vitest";
import {paymentStatus, paymentBlocksDeparture, paymentLabel} from "./required-payment";
describe("validation de paiement pilote",()=>{
 it.each(["required","pending","expired","failed","review_required","unavailable"])("%s interdit le départ",s=>{
  expect(paymentBlocksDeparture(paymentStatus(s))).toBe(true);
  expect(paymentLabel(paymentStatus(s))).not.toMatch(/confirmée|réglé$/);
 });
 it("le règlement signé ou une course hors périmètre ne bloque pas",()=>{
  expect(paymentBlocksDeparture(paymentStatus("paid"))).toBe(false);
  expect(paymentBlocksDeparture(paymentStatus("not_required"))).toBe(false);
 });
 it("état inconnu ne confirme rien",()=>expect(paymentStatus("invalid")).toBe("unavailable"));
});
