import { expect, it } from "vitest";
import { readRideText } from "./intake-local";
import { startDialogue, nextQuestion, answerDialogue, finishDialogue, seatRequestSummary, seatNeedsForBooking, seatBookingIssue } from "./reservation-dialogue";
const NOW = new Date("2026-12-26T11:30:00Z");
const blank = () => startDialogue(readRideText("", NOW));
function answer(state: ReturnType<typeof blank>, field: NonNullable<ReturnType<typeof nextQuestion>>, value: unknown) {
  const result = answerDialogue(state, field, value, NOW);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}
it("demande seulement les données manquantes et vérifie la date lue", () => {
  const d = startDialogue(readRideText("De Rezé à Clisson demain à 9h, 2 passagers, sans bagages", NOW));
  expect(nextQuestion(d,NOW)).toBe("pickupAt");
  const ready = answer(d,"pickupAt","2026-12-27T09:00");
  expect(nextQuestion(ready,NOW)).toBe("seats");
  expect(ready.draft.luggage).toBe(0);
  expect(finishDialogue(ready,NOW)).toBeNull();
});
it("un parcours sans message initial recueille toutes les informations avant relecture", () => {
  let s = blank();
  expect(nextQuestion(s,NOW)).toBe("pickupAddress");
  s = answer(s,"pickupAddress","Gare de Nantes"); s = answer(s,"dropoffAddress","Aéroport Nantes Atlantique");
  s = answer(s,"pickupAt","2026-12-27T10:00"); s = answer(s,"passengers",3); s = answer(s,"luggage",0);
  s = answer(s,"seats",{baby_seat:1,child_seat:1,booster:0});
  expect(nextQuestion(s,NOW)).toBeNull();
  const d = finishDialogue(s,NOW)!;
  expect(d.options).toEqual({baby_seat:1,child_seat:1});
  expect(d.luggage).toBe(0);
  expect(d.uncertain).toContain("pickupAddress");
  expect(seatRequestSummary(d)).toContain("1 siège bébé");
});
it("ne traite ni champ inattendu ni double réponse", () => {
  const s = blank();
  expect(answerDialogue(s,"passengers",2,NOW).ok).toBe(false);
  const a = answer(s,"pickupAddress","Gare de Nantes");
  expect(answerDialogue(a,"pickupAddress","Aéroport Nantes",NOW).ok).toBe(false);
  expect(a.draft.pickupAddress).toBe("Gare de Nantes");
});
it("refuse horaires passés, impossibles ou trop proches", () => {
  const s = answer(answer(blank(),"pickupAddress","Nantes"),"dropoffAddress","Rezé");
  for (const v of ["2026-12-25T10:00","2026-12-26T12:45","2026-02-31T12:00","2027-03-28T02:30","demain"]) expect(answerDialogue(s,"pickupAt",v,NOW).ok).toBe(false);
});
it("refuse les nombres invalides et conserve la distinction zéro / inconnu", () => {
  let s = answer(answer(blank(),"pickupAddress","Nantes"),"dropoffAddress","Rezé");
  s=answer(s,"pickupAt","2026-12-27T10:00");
  for (const v of [0,9,"2",2.5]) expect(answerDialogue(s,"passengers",v,NOW).ok).toBe(false);
  s=answer(s,"passengers",2);
  expect(s.draft.luggage).toBeNull();
  for (const v of [-1,11,1.5,"0",null]) expect(answerDialogue(s,"luggage",v,NOW).ok).toBe(false);
  s=answer(s,"luggage",0);
  expect(answerDialogue(s,"seats",{baby_seat:3,child_seat:0,booster:0},NOW).ok).toBe(false);
  expect(answerDialogue(s,"seats",{},NOW).ok).toBe(false);
  s=answer(s,"seats",{baby_seat:0,child_seat:0,booster:0});
  expect(seatRequestSummary(finishDialogue(s,NOW)!)).toBe("Aucun siège enfant demandé.");
});
it("un besoin ancien de siège est réexaminé, sans imposer une option lue", () => {
  let s=startDialogue(readRideText("De Rezé à Clisson demain à 9h avec un siège bébé, 2 passagers et 2 valises",NOW));
  s=answer(s,"pickupAt","2026-12-27T09:00");
  expect(nextQuestion(s,NOW)).toBe("seats");
  s=answer(s,"seats",{baby_seat:0,child_seat:0,booster:0});
  expect(finishDialogue(s,NOW)?.options.baby_seat).toBeUndefined();
});

it("reprend les quantités de sièges sans les effacer quand le chauffeur ne les propose pas",()=>{
  const draft={...readRideText("De Rezé à Clisson demain à 9h",NOW),options:{baby_seat:2,child_seat:1,pet:1}};
  const chosen=seatNeedsForBooking(draft);
  expect(chosen).toEqual({baby_seat:2,child_seat:1});
  expect(seatBookingIssue(chosen,{baby_seat:500},3)).toEqual({unsupported:["child_seat"],excess:false});
  expect(seatBookingIssue(chosen,{baby_seat:500,child_seat:500},2)).toEqual({unsupported:[],excess:true});
  expect(seatBookingIssue({baby_seat:4},{baby_seat:500},5)).toEqual({unsupported:["baby_seat"],excess:false});
  expect(seatBookingIssue(chosen,{baby_seat:0,child_seat:500},3)).toEqual({unsupported:[],excess:false});
});
