import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareLabelField } from '../lib/label-comparison.js';

test('compares complete labels conservatively, including day and strength', () => {
  assert.equal(compareLabelField('Fictional   sample', 'fictional sample'), 'Matches entry');
  assert.equal(compareLabelField('Fictional 500 mg', 'Fictional 50 mg'), 'Different from entry');
  assert.equal(compareLabelField('2028-12-01', '2028-12-31'), 'Different from entry');
  assert.equal(compareLabelField('DEMO-X', ''), 'Not read');
  assert.equal(compareLabelField('', 'DEMO-X'), 'Not entered');
});
