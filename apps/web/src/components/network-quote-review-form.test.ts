import * as React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {afterEach,beforeEach,describe,it,expect,vi} from "vitest";
import type {PrivateNetworkQuoteReview} from "@/lib/network-publication";
vi.mock("@/app/espace/courses/[id]/network-publication-action",()=>({reviewNetworkQuoteAction:async()=>null}));
vi.mock("@/app/admin/dispatch/agenda/network-quote-actions",()=>({checkNetworkQuoteAction:async()=>null,sendNetworkQuoteOfferAction:async()=>null,replaceNetworkRepriceAction:async()=>null}));
const {NetworkQuoteReviewForm}=await import("./network-quote-review-form");
const review:PrivateNetworkQuoteReview={invite_id:"11111111-1111-4111-8111-111111111111",company:"Chauffeur fictif",total_cents:6500,state:"checked",owner_reviewed_at:"2026-12-23T09:10:00Z",admin_checked_at:"2026-12-23T09:11:00Z",can_finalize:false,price_changed:true,current_cents:7000,reprice:{previous_cents:7000,new_cents:6500,state:"consented",consented_at:"2026-12-23T09:12:00Z"}};
const render=(r:PrivateNetworkQuoteReview,mode:"admin"|"owner"="admin")=>renderToStaticMarkup(React.createElement(NetworkQuoteReviewForm,{reference:"RV-2612-004200",review:r,mode}));
beforeEach(()=>vi.stubGlobal("React",React));afterEach(()=>vi.unstubAllGlobals());
describe("conversion du devis par l’administration",()=>{
 it("affiche les deux prix et l’accord explicite",()=>{const html=render(review);expect(html).toContain("70,00");expect(html).toContain("65,00");expect(html).toContain("Remplacer et proposer la course");expect(html).toContain('name="previousCents" value="7000"');expect(html).toContain("sous réserve de son acceptation");});
 it("le référent ne peut pas convertir, et un accord expiré ou bloqué ne propose aucune action",()=>{expect(render(review,"owner")).toBe("");for(const state of ["stale","blocked","ready","replaced"] as const)expect(render({...review,reprice:{...review.reprice!,state}})).toBe("");});
});
