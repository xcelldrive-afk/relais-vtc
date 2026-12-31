import {it as test,expect} from 'vitest';
import { addressEnterAction } from './address-keyboard';
const input={selected:false,visible:false,active:-1,count:0,resolving:false,disabled:false,composing:false};
test('unselected, incomplete or pending address must never submit the parent form',()=>{
 expect(addressEnterAction(input)).toBe('wait');
 expect(addressEnterAction({...input,resolving:true,count:3,visible:true,active:0})).toBe('wait');
});
test('Enter opens but never silently chooses first suggestion',()=>{
 expect(addressEnterAction({...input,count:3})).toBe('open');
 expect(addressEnterAction({...input,count:3,visible:true})).toBe('open');
 expect(addressEnterAction({...input,count:3,visible:true,active:3})).toBe('open');
 expect(addressEnterAction({...input,count:3,visible:true,active:1})).toBe('choose');
});
test('preserve submission on a confirmed address and composition',()=>{
 expect(addressEnterAction({...input,selected:true})).toBe('native');
 expect(addressEnterAction({...input,composing:true,count:3,visible:true,active:1})).toBe('native');
 expect(addressEnterAction({...input,disabled:true})).toBe('native');
});