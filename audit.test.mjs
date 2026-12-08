import assert from 'node:assert/strict';
import test from 'node:test';
import { audit, contrast, diff } from './audit.mjs';

const white = [255, 255, 255];
const black = [0, 0, 0];
const target = { id: 'label', label: 'Component label', action: true, focusable: true,
  text: true, fontSize: 14, fontWeight: 400, foreground: black, background: white };
const snapshot = { width: 320, scrollWidth: 320, targets: [target] };

test('sRGB contrast calculation has exact extremes and is symmetric', () => {
  assert.equal(contrast(white, black), 21);
  assert.equal(contrast(black, white), 21);
  assert.equal(contrast(black, black), 1);
});

test('reports newly introduced reflow, focus, and contrast failures', () => {
  const candidate = { ...snapshot, scrollWidth: 470, targets: [{ ...target, focusable: false, foreground: [154, 158, 170] }] };
  const result = diff(snapshot, candidate);
  assert.deepEqual(result.added.map(({ check }) => check), ['Reflow', 'Keyboard', 'Contrast']);
  assert.deepEqual(diff(candidate, snapshot).fixed, result.added);
});

test('large text has a different threshold and unknown colors are reported as skipped', () => {
  const medium = [142, 142, 142];
  assert.equal(audit({ ...snapshot, targets: [{ ...target, foreground: medium }] }).failures.length, 1);
  assert.equal(audit({ ...snapshot, targets: [{ ...target, foreground: medium, fontSize: 24 }] }).failures.length, 0);
  assert.equal(audit({ ...snapshot, targets: [{ ...target, background: null }] }).skipped.length, 1);
});

test('rejects invalid and duplicate capture targets', () => {
  assert.throws(() => audit({ ...snapshot, targets: [target, target] }), /target/);
  assert.throws(() => audit({ ...snapshot, width: -1 }), /dimensions/);
});
