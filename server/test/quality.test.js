import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeQuality } from '../quality.js';

const step = { title: 'Check', instruction: 'Read logs', expectedOutcome: 'No errors' };

test('empty or missing steps fail all checks with suggestions', () => {
  for (const steps of [[], undefined, null]) {
    const result = analyzeQuality(steps);
    assert.equal(result.score, 0);
    assert.ok(result.checks.every(check => !check.passed && check.suggestion));
  }
});

test('three complete steps earn the final 25 points', () => {
  for (const count of [1, 2, 3, 4]) {
    const result = analyzeQuality(Array(count).fill(step));
    assert.equal(result.score, count < 3 ? 75 : 100);
    assert.equal(result.checks[0].passed, count >= 3);
  }
});

test('each field fails independently and identifies all affected steps', () => {
  for (const [index, key] of Object.keys(step).entries()) {
    const incomplete = { ...step };
    delete incomplete[key];
    const result = analyzeQuality([step, incomplete, { ...step, [key]: '  \t' }]);
    assert.equal(result.score, 75);
    assert.equal(result.checks[index + 1].passed, false);
    assert.match(result.checks[index + 1].suggestion, /steps 2, 3/);
  }
});

test('multiple field failures accumulate', () => {
  assert.equal(analyzeQuality([step, { ...step, title: 42, instruction: null }, step]).score, 50);
});
