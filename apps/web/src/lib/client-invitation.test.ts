import {describe,expect,it} from "vitest";
import {buildClientInvitationUrl,parseClientInvitationFragment,parsePendingInvite,serializePendingInvite,invitationDestination} from "./client-invitation";
const code="ab".repeat(24);
describe("lien d’invitation client",()=>{
 it("ne met ni le code ni le contact dans une query serveur",()=>{
  const url=new URL(buildClientInvitationUrl("https://relais-preview.vercel.app",{code,kind:"email"}));
  expect(url.pathname).toBe("/invitation");expect(url.search).toBe("");expect(parseClientInvitationFragment(url.hash)).toEqual({code,kind:"email"});
 });
 it("rejette les fragments malformés ou une destination externe",()=>{
  expect(parseClientInvitationFragment(`#code=${code}&kind=email&next=https%3A%2F%2Fexample.test`)).toBeNull();
  expect(parseClientInvitationFragment(`#code=${code}&code=${code}&kind=email`)).toBeNull();
  expect(parseClientInvitationFragment("#code=abc&kind=phone")).toBeNull();
  expect(()=>buildClientInvitationUrl("https://example.test/other",{code,kind:"email"})).toThrow();
 });
 it("restaure l’invitation depuis un cookie borné et sans identité",()=>{
  expect(parsePendingInvite(serializePendingInvite({code,kind:"phone"}))).toEqual({code,kind:"phone"});
  expect(parsePendingInvite(`phone.${code}.extra`)).toBeNull();expect(parsePendingInvite(`other.${code}`)).toBeNull();
 });
 it("ouvre l’inscription passager et non l’espace chauffeur, avec ou sans compte",()=>{
  expect(invitationDestination("email",false)).toBe("/inscription?espace=passager");
  expect(invitationDestination("phone",false)).toBe("/connexion/telephone?mode=invitation");
  expect(invitationDestination("email",true)).toBe("/passager");
 });
});
