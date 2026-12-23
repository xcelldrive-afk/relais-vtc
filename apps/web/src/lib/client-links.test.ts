import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";
const db=createFakeDb();
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
const { createClientInvite, previewClientInvite, claimClientInvite, passengerClientLink }=await import("./client-links");
const id="11111111-1111-1111-1111-111111111111", c="22222222-2222-2222-2222-222222222222", code="ab".repeat(24);
beforeEach(()=>db.reset());
describe("rattachement compte passager",()=>{
  it("crée un secret aléatoire et ne persiste que son hash",async()=>{
    db.replies.push([[{expiry:"2026-12-24T05:30:00Z"}]]);
    const r=await createClientInvite(id,c);
    expect(r.code).toMatch(/^[a-f0-9]{48}$/);
    expect(db.calls[0]!.queries[0]!.values[1]).toMatch(/^[a-f0-9]{64}$/);
    expect(db.calls[0]!.queries[0]!.values).not.toContain(r.code);
  });
  it("invite invalide sans requête",async()=>{
    expect(await previewClientInvite(id,"factice","test@example.test")).toBeNull();
    expect(await claimClientInvite(id,"factice","test@example.test")).toBe("invalid");
    expect(db.calls).toHaveLength(0);
  });
  it("confirmation via hash et e-mail du compte",async()=>{
    db.replies.push([[{status:"linked"}]]);
    expect(await claimClientInvite(id,code,"client@example.test")).toBe("linked");
    expect(db.calls[0]!.userId).toBe(id);
    expect(db.calls[0]!.queries[0]!.values[0]).not.toBe(code);
    expect(db.calls[0]!.queries[0]!.values[1]).toBe("client@example.test");
  });
  it("ne renvoie que le nom de la société liée",async()=>{
    db.replies.push([[{data:{company:"Fictif",slug:"fictif",linked_at:"2026-12-23T05:30:00Z",email:"private@example.test"}}]]);
    expect(await passengerClientLink(id)).toEqual({company:"Fictif",slug:"fictif",linkedAt:new Date("2026-12-23T05:30:00Z")});
  });
});
