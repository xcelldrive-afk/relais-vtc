import {expect,it,vi} from "vitest";
import {prepareSeriesAttempt,seriesNeedsVerification} from "./series-attempt";
const rows=[{at:"2027-01-08T08:30",cents:4400},{at:"2027-01-15T08:30",cents:4500}];
it("même liste, même UUID, même prix, y compris si l'ordre change",()=>{
 const id=vi.fn().mockReturnValueOnce("id-1").mockReturnValueOnce("id-2");
 const first=prepareSeriesAttempt(null,[...rows].reverse(),false,id);
 expect(first).toMatchObject({id:"id-1",rides:rows});
 expect(prepareSeriesAttempt(first,rows,true,id)).toEqual(first);
 expect(id).toHaveBeenCalledOnce();
});
it("tentative incertaine : changement de dates, prix ou sélection interdit, aucun nouvel UUID",()=>{
 const id=vi.fn().mockReturnValue("id-1");
 const first=prepareSeriesAttempt(null,rows,false,id);
 for(const changed of [[rows[0]!],[{...rows[0]!,cents:4600},rows[1]!],[]])expect(prepareSeriesAttempt(first,changed,true,id)).toBeNull();
 expect(prepareSeriesAttempt(null,rows,true,id)).toBeNull();expect(id).toHaveBeenCalledOnce();
});
it("après une erreur certaine, nouvelle liste et identifiant distinct autorisés",()=>{
 const id=vi.fn().mockReturnValueOnce("id-1").mockReturnValueOnce("id-2");
 const first=prepareSeriesAttempt(null,rows,false,id);
 const second=prepareSeriesAttempt(first,[rows[0]!],false,id);
 expect(second).toMatchObject({id:"id-2",rides:[rows[0]]});
 expect(id).toHaveBeenCalledTimes(2);
});
it("copie des champs et refus des dates dupliquées et prix invalides",()=>{
 const id=vi.fn().mockReturnValue("id-1"),input=rows.map(r=>({...r}));
 const first=prepareSeriesAttempt(null,input,false,id);
 input[0]!.cents=1;
 expect(first?.rides).toEqual(rows);
 for(const invalid of [[rows[0]!,rows[0]!],[{at:"bad",cents:100}],[{...rows[0]!,cents:-1}],[{...rows[0]!,cents:1.5}],[]])expect(prepareSeriesAttempt(null,invalid,false,id)).toBeNull();
 expect(id).toHaveBeenCalledOnce();
});
it("seule une réussite vérifiée libère un verrou incertain, pas une erreur ultérieure",()=>{
 expect(seriesNeedsVerification(false,{uncertain:true})).toBe(true);
 expect(seriesNeedsVerification(true,{})).toBe(true);
 expect(seriesNeedsVerification(true,{uncertain:false})).toBe(true);
 expect(seriesNeedsVerification(false,{uncertain:false})).toBe(false);
 expect(seriesNeedsVerification(true,{href:"/passager/courses?serie=uuid"})).toBe(false);
});
