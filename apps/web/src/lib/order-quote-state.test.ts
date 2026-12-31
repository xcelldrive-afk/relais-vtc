import {it as test,expect} from 'vitest';
import { currentOrderQuote } from './order-quote-state';
const base={totalCents:4500},withSeat={totalCents:5000},newBase={totalCents:4600};
test('remove last option: old base quote must not be used, even if key matches',()=>{
 const first={key:'{}',revision:0,quote:base};
 expect(currentOrderQuote('{}',0,first)).toBe(base);
 expect(currentOrderQuote('{}',2,first)).toBe(undefined);
 expect(currentOrderQuote('{}',2,{key:'seat',revision:1,quote:withSeat})).toBe(undefined);
 expect(currentOrderQuote('{}',2,{key:'{}',revision:2,quote:newBase})).toBe(newBase);
});
test('failed quote is unavailable; explicit retry switches to loading without losing choice',()=>{
 const failed={key:'seat',revision:1,quote:null};
 expect(currentOrderQuote('seat',1,failed)).toBe(null);
 expect(currentOrderQuote('seat',2,failed)).toBe(undefined);
 expect(currentOrderQuote('seat',2,{key:'seat',revision:2,quote:withSeat})).toBe(withSeat);
});
test('even identical option sets at different revisions cannot display delayed quotes',()=>{
 const old={key:'seat',revision:1,quote:withSeat};
 expect(currentOrderQuote('seat',3,old)).toBe(undefined);
 expect(currentOrderQuote('other',1,old)).toBe(undefined);
 expect(currentOrderQuote('seat',3,{key:'seat',revision:3,quote:{totalCents:5200}})?.totalCents).toBe(5200);
});
