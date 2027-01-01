import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectionsCsv } from '../lib/csv.js';

test('exports only completed displayed records and no private notes or codes', () => {
  const csv = collectionsCsv([
    {request_id: 1, medicine_name:'Fictional "sample", pack', quantity:2, unit:'strips', status:'COLLECTED', completed_at:'2027-01-01T10:00:00', code:'1234', note:'PRIVATE NOTE'},
    {request_id: 2, medicine_name:'Pending sample', status:'PENDING'},
  ]);
  assert.match(csv, /"Fictional ""sample"", pack"/);
  assert.match(csv, /"2","strips","2027-01-01T10:00:00"/);
  assert.doesNotMatch(csv, /Pending sample|PRIVATE NOTE|1234/);
});

test('neutralizes spreadsheet formulas, including whitespace prefixed values', () => {
  for(const name of ['=1+1','  +1+1','\t@SUM(1)','\n-2+3','\r=2+2']) {
    const csv = collectionsCsv([{request_id: 1,medicine_name:name,status:'COLLECTED'}]);
    assert.ok(csv.includes('"\'' + name + '"'));
  }
});
