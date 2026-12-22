import assert from 'node:assert/strict';
import { test } from 'node:test';
import { braid } from '../src/utils/guilloche.ts';

/** Follows a path through its transform and returns every point it passes through. */
function trace({ transform, paths }: ReturnType<typeof braid>, thread = 0): [x: number, y: number][] {
  const numbers = (text: string) => (text.match(/-?[\d.]+/g) ?? []).map(Number);
  const [offset, scale] = numbers(transform);
  const [start, curves] = paths[thread].slice(1).split('s');
  let [x, y] = numbers(start);
  const points: [number, number][] = [[offset, y]];
  const steps = numbers(curves);
  for (let i = 0; i < steps.length; i += 4) points.push([offset + (x += steps[i + 2]) * scale, (y += steps[i + 3])]);
  return points;
}

const wave = { threads: 9, middle: 200, amplitude: 150, length: 120 };

test('every thread is pinched at both ends of its span and stays inside its amplitude', () => {
  const woven = braid({ start: 100, end: 900 }, wave);
  assert.equal(woven.paths.length, 9);
  woven.paths.forEach((_, thread) => {
    const points = trace(woven, thread);
    assert.deepEqual(points[0], [100, 200]);
    assert.ok(Math.abs(points.at(-1)![0] - 900) < 1);
    assert.equal(points.at(-1)![1], 200);
    assert.ok(points.every(([, y]) => Math.abs(y - 200) <= 150));
    assert.ok(points.some(([, y]) => Math.abs(y - 200) > 120), 'the thread never swells');
  });
});

test('a braid with a crest stays at full width from there to its end', () => {
  const tail = trace(braid({ start: 0, end: 1200, crest: 400 }, wave)).filter(([x]) => x >= 1000);
  assert.ok(Math.max(...tail.map(([, y]) => y)) > 320);
  assert.ok(Math.min(...tail.map(([, y]) => y)) < 80);
});
