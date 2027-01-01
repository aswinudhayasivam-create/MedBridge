import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractCandidates } from '../lib/ocr.js';

test('extracts name, batch and numeric expiry from synthetic label text', () => {
  const found = extractCandidates('PARACETAMOL 500mg Tablets\nBatch No: AB12CD34\nMfg 01/2026\nExp 06/2028\nStore cool and dry');
  assert.equal(found.name, 'PARACETAMOL 500mg Tablets');
  assert.equal(found.batch, 'AB12CD34');
  assert.equal(found.expiry, '2028-06-01');
});
test('accepts B.No phrasing and month-name expiry', () => {
  const found = extractCandidates('Amoxicillin 250mg\nB.No: XYZ-900\nUse before Mar 2028');
  assert.equal(found.batch, 'XYZ-900');
  assert.equal(found.expiry, '2028-03-01');
});
test('returns blanks for unreadable text and never invents values', () => {
  const found = extractCandidates('@@## 111 ***');
  assert.deepEqual(found, { name: '', batch: '', expiry: '' });
});
test('rejects impossible dates instead of guessing', () => {
  assert.equal(extractCandidates('Vitamin C\nExp 13/2099').expiry, '');
  assert.equal(extractCandidates('Expiry: 2027-02-29').expiry, '');
  assert.equal(extractCandidates('Vitamin C\nExp 02/99').expiry, '2099-02-01');
});
test('parses the bundled synthetic label wording exactly', () => {
  const found = extractCandidates('SYNTHETIC DEMO LABEL - NOT FOR MEDICAL USE\nParacetamol 500 mg | Fictional tablets\nBatch: DEMO-2026 | Expiry: 2027-08-01\nNo active medicine. No patient information.');
  assert.equal(found.name, 'Paracetamol 500 mg  Fictional tablets'.replace(/\s+/g, ' '));
  assert.equal(found.batch, 'DEMO-2026');
  assert.equal(found.expiry, '2027-08-01');
});
test('suggestions only: result carries no confirmation flag', () => {
  const found = extractCandidates('PARACETAMOL\nBatch: AB1234\nExp 06/2028');
  assert.equal('photoConfirmed' in found, false);
  assert.equal('confirmed' in found, false);
});

test('dynamically dated sample follows the local calendar and remains at least three months away', async () => {
  const { syntheticSample } = await import('../lib/synthetic-label.js');
  for (const [reference, expiry] of [
    ['2027-01-31T18:29:59Z', '2028-01-01'],
    ['2027-01-31T18:30:00Z', '2028-02-01'],
    ['2027-12-31T18:30:00Z', '2029-01-01'],
    ['2028-02-29T20:00:00Z', '2029-03-01'],
  ]) {
    const sample = syntheticSample(new Date(reference), '1a2b3c4d');
    assert.equal(sample.expiry, expiry);
    assert.equal(sample.batch, 'DEMO-1A2B3C4D');
    const parsed = extractCandidates(`SYNTHETIC DEMO LABEL - NOT FOR MEDICAL USE\n${sample.name}\nBatch: ${sample.batch}\nExpiry: ${sample.expiry}`);
    assert.deepEqual(parsed, sample);
  }
});

test('uses the expiry marker rather than the manufacturing date on the same line', () => {
  assert.equal(extractCandidates('Fictional tablets 500 mg\nBatch B2041 MFG 09/2025 EXP 08/2027').expiry, '2027-08-01');
  assert.equal(extractCandidates('MFG 09/2025 EXP 05/08/2027').expiry, '2027-08-05');
  assert.equal(extractCandidates('EXP\n11/2029').expiry, '2029-11-01');
  assert.equal(extractCandidates('Use before 2027-08').expiry, '2027-08-01');
  assert.equal(extractCandidates('Exp. Date 08-2027').expiry, '2027-08-01');
  assert.equal(extractCandidates('EXP 29/02/2028').expiry, '2028-02-29');
  assert.equal(extractCandidates('EXP 31/02/2027').expiry, '');
  assert.equal(extractCandidates('EXP MFG 09/2025').expiry, '');
  assert.equal(extractCandidates('MFG 09/2025').expiry, '');
});

test('reads batch values across line breaks without harvesting dates', () => {
  assert.equal(extractCandidates('Batch No\nC7719\nEXP 08/2027').batch, 'C7719');
  assert.equal(extractCandidates('Lot A-1234').batch, 'A-1234');
  assert.equal(extractCandidates('Batch: MFG 09/2025 EXP 08/2027').batch, '');
});
