import {describe,it,expect} from "vitest";
import {paymentEvidence,verifyCommissionRead,type PaymentEvidenceInput} from "./reconciliation";
const paidAttempt={number:1,state:"paid",cents:7000,createdAt:new Date("2026-12-23T12:00:00Z"),expiresAt:new Date("2026-12-23T12:45:00Z"),paidAt:new Date("2026-12-23T12:30:00Z"),localExpired:false} as const;
const paid:PaymentEvidenceInput={state:"paid",bookingStatus:"completed",priceCents:7000,attempts:[paidAttempt]};
const recorded={state:"recorded",totalCents:7000,stripeCents:130,platformCents:344,sharerCents:1031,driverCents:5495,commissionBp:1500,platformBp:500,waitingCents:0} as const;
describe("contrôle de concordance des règlements de test",()=>{
 it("ne qualifie un contrôle de preuve que pour une seule tentative validée concordante",()=>{
  expect(paymentEvidence(paid)).toMatchObject({canReadSplit:true,issues:[]});
  expect(paymentEvidence({...paid,attempts:[paidAttempt,{...paidAttempt,number:2}]})).toMatchObject({canReadSplit:false,issues:expect.arrayContaining(["multiple_paid"])});
  expect(paymentEvidence({...paid,priceCents:7001})).toMatchObject({canReadSplit:false,issues:expect.arrayContaining(["amount_mismatch"])});
  expect(paymentEvidence({...paid,attempts:[{...paidAttempt,paidAt:null}]})).toMatchObject({canReadSplit:false,issues:expect.arrayContaining(["event_missing"])});
 });
 it("distingue un autre essai ouvert ou anomalie d'un ancien échec clos",()=>{
  expect(paymentEvidence({...paid,attempts:[paidAttempt,{...paidAttempt,number:2,state:"pending",paidAt:null}]}).issues).toContain("other_open");
  expect(paymentEvidence({...paid,attempts:[paidAttempt,{...paidAttempt,number:2,state:"failed",paidAt:null}]}).canReadSplit).toBe(true);
 });
 it("ne suppose pas de paiement quand l'échéance locale est dépassée",()=>{
  const result=paymentEvidence({state:"expired",bookingStatus:"accepted",priceCents:7000,attempts:[{...paidAttempt,state:"pending",paidAt:null,localExpired:true}]});
  expect(result.canReadSplit).toBe(false);expect(result.issues).toContain("local_expiry");
 });
 it("une anomalie avec événement enregistré ne devient pas un règlement validé",()=>{
  expect(paymentEvidence({...paid,state:"review_required",bookingStatus:"cancelled",attempts:[{...paidAttempt,state:"review_required"}]})).toMatchObject({canReadSplit:false,issues:expect.arrayContaining(["cancelled","event_review"])});
 });
 it("vérifie la cohérence du deuxième relevé avec le premier, statut et montant",()=>{
  expect(verifyCommissionRead(paid,recorded)).toEqual(recorded);
  expect(verifyCommissionRead({...paid,bookingStatus:"accepted"},recorded)).toEqual({state:"review"});
  expect(verifyCommissionRead(paid,{...recorded,state:"estimated"})).toEqual({state:"review"});
  expect(verifyCommissionRead(paid,{...recorded,totalCents:7001})).toEqual({state:"review"});
  expect(verifyCommissionRead(paid,{state:"unverified"})).toEqual({state:"review"});
  expect(verifyCommissionRead(paid,{state:"unavailable"})).toEqual({state:"unavailable"});
 });
});
