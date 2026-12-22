type Point = [x: number, y: number];

const TAU = Math.PI * 2;

/** One thread of a braid, pinched at both ends; with a `crest` it stays at full width from there on. */
export function threadPath(
  span: { start: number; end: number; crest?: number },
  wave: { middle: number; amplitude: number; length: number; phase: number },
): string {
  const width = span.end - span.start;
  const steps = Math.max(10, Math.ceil((width / wave.length) * 8));

  return smoothPath(
    Array.from({ length: steps + 1 }, (_, i): Point => {
      const x = span.start + (width * i) / steps;
      const swell =
        span.crest === undefined
          ? Math.sin((Math.PI * i) / steps)
          : Math.sin((Math.PI / 2) * Math.min(1, (x - span.start) / (span.crest - span.start)));
      return [x, wave.middle + wave.amplitude * Math.max(0, swell) ** 0.7 * Math.sin((TAU * x) / wave.length + wave.phase)];
    }),
  );
}

/** Catmull-Rom through the points, as relative integers: a third of the bytes of absolute decimals. */
function smoothPath(points: Point[]): string {
  const at = (i: number) => points[Math.min(Math.max(i, 0), points.length - 1)];
  const cursor = points[0].map(Math.round) as Point;
  let path = `M${cursor.join(' ')}c`;

  for (let i = 0; i < points.length - 1; i++) {
    const [before, from, to, next] = [at(i - 1), points[i], points[i + 1], at(i + 2)];
    const numbers = [
      from.map((v, axis) => v + (to[axis] - before[axis]) / 6),
      to.map((v, axis) => v - (next[axis] - from[axis]) / 6),
      to,
    ].flatMap((point) => point.map((v, axis) => Math.round(v) - cursor[axis]));
    path += (path.endsWith('c') ? '' : ' ') + numbers.join(' ');
    cursor[0] += numbers[4];
    cursor[1] += numbers[5];
  }
  return path.replaceAll(' -', '-');
}
