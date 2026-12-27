import assert from 'node:assert/strict';import {test} from 'node:test';
import {batch,decide,FILES} from './migrate-approved-pilot-0062-0063.mjs';
const state={database:'relais_pilote',consents:false,consent_fn:false,replacements:false,replace_fn:false,fingerprint:false,fingerprint_fn:false};
test('lot strictement limité à 0062 et 0063',async()=>{const files=await batch();assert.deepEqual(files.map(f=>f.name),FILES);assert.equal(files.length,2);assert(files.every(f=>f.sql.length>100&&!/^BEGIN;$/m.test(f.sql)&&!/^COMMIT;$/m.test(f.sql)));});
test('refuse base non autorisée, lot partiel et marqueurs absents',()=>{assert.equal(decide(state),'apply');assert.equal(decide({...state,consents:true,consent_fn:true,replacements:true,replace_fn:true,fingerprint:true,fingerprint_fn:true}),'skip');assert.throws(()=>decide({...state,consents:true}),/partiel/);assert.throws(()=>decide({...state,database:'relais'}),/conforme/);assert.throws(()=>decide({database:'relais_pilote'}),/partiel/);});
