import assert from 'node:assert/strict';
import { test } from 'node:test';
import { threadPath } from '../src/utils/guilloche.ts';

/** Follows a relative path and returns every point it passes through. */
function trace(path: string): number[][] {
  const [start, curves] = path.slice(1).split('c');
  const numbers = (text: string) => (text.match(/-?\d+/g) ?? []).map(Number);
  let [x, y] = numbers(start);
  const points = [[x, y]];
  const steps = numbers(curves);
  for (let i = 0; i < steps.length; i += 6) points.push([(x += steps[i + 4]), (y += steps[i + 5])]);
  return points;
}

const wave = { middle: 200, amplitude: 150, length: 120, phase: 1 };

test('a finished thread is pinched at both ends and stays inside its amplitude', () => {
  const points = trace(threadPath({ start: 100, end: 900 }, wave));
  assert.deepEqual(points[0], [100, 200]);
  assert.deepEqual(points.at(-1), [900, 200]);
  assert.ok(points.every(([, y]) => Math.abs(y - 200) <= 150));
  assert.ok(points.some(([, y]) => Math.abs(y - 200) > 120), 'the thread never swells');
});

test('a thread with a crest stays at full width from there to its end', () => {
  const tops = trace(threadPath({ start: 0, end: 1200, crest: 400 }, { ...wave, length: 100, phase: 0 }))
    .filter(([x]) => x >= 400)
    .map(([, y]) => y);
  assert.ok(Math.max(...tops) >= 349 && Math.min(...tops) <= 51);
});
