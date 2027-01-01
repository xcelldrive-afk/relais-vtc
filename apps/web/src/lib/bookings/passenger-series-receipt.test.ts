import {beforeEach,expect,it,vi} from "vitest";
const query=vi.fn();vi.mock("@/lib/db",()=>({sqlOwner:()=>query}));
const {isSeriesReceiptId,readPassengerSeriesReceipt}=await import("./passenger-series-receipt");
const U="11111111-1111-4111-8111-111111111111",S="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
beforeEach(()=>query.mockReset());
it("UUID v4 exact uniquement, ni nombre ni tableau",async()=>{
 expect(isSeriesReceiptId(S)).toBe(true);
 for(const value of ["12-12","bad",[S],null,undefined,"aaaaaaaa-aaaa-1aaa-8aaa-aaaaaaaaaaaa"])expect(isSeriesReceiptId(value)).toBe(false);
 expect(await readPassengerSeriesReceipt(U,"12-12")).toBeNull();expect(await readPassengerSeriesReceipt("bad",S)).toBeNull();expect(query).not.toHaveBeenCalled();
});
it("compte la série récente uniquement si tous les dossiers appartiennent au compte",async()=>{
 query.mockResolvedValue([{count:3}]);
 await expect(readPassengerSeriesReceipt(U,S)).resolves.toEqual({count:3});
 const [strings,...values]=query.mock.calls[0]!,sql=(strings as string[]).join("?");
 expect(sql).toContain("app.booking_series");expect(sql).toContain("app.passenger_booking_accounts");
 expect(sql).toContain("count(*) FILTER (WHERE a.passenger_user_id");
 expect(sql).toContain("= count(*)");expect(sql).toContain("24 hours");
 expect(sql).toContain("BETWEEN 1 AND 12");expect(values).toContain(U);expect(values).toContain(S);
 expect(sql).not.toContain("tracking_token");expect(sql).not.toContain("client_name");
});
it("aucune information sur une autre série, expirée ou incohérente",async()=>{
 for(const rows of [[],[{count:0}],[{count:13}],[{count:"2.5"}],[{count:2},{count:2}]]){
  query.mockResolvedValueOnce(rows);expect(await readPassengerSeriesReceipt(U,S)).toBeNull();
 }
 expect(query).toHaveBeenCalledTimes(5);
});
it("panne distincte du reçu inexistant",async()=>{
 query.mockRejectedValueOnce(Error("offline"));await expect(readPassengerSeriesReceipt(U,S)).rejects.toThrow("offline");
});
