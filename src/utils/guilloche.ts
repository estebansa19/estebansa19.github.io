const TAU = Math.PI * 2;

interface Braid {
  /** Puts the paths, which are drawn in steps of 3 units, onto the span. */
  transform: string;
  paths: string[];
}

/** Interwoven waves, pinched at both ends of the span; with a `crest` they stay at full width from there on. */
export function braid(
  span: { start: number; end: number; crest?: number },
  { threads, middle, amplitude, length }: { threads: number; middle: number; amplitude: number; length: number },
): Braid {
  const width = span.end - span.start;
  const steps = Math.max(10, Math.ceil((width / length) * 6));

  const heights = (phase: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const x = span.start + (width * i) / steps;
      const swell =
        span.crest === undefined
          ? Math.sin((Math.PI * i) / steps)
          : Math.sin((Math.PI / 2) * Math.min(1, (x - span.start) / (span.crest - span.start)));
      return middle + amplitude * Math.max(0, swell) ** 0.7 * Math.sin((TAU * x) / length + phase);
    });

  return {
    transform: `translate(${span.start.toFixed(1)}) scale(${(width / steps / 3).toFixed(4)} 1)`,
    paths: Array.from({ length: threads }, (_, thread) => smoothPath(heights((TAU * thread) / threads))),
  };
}

/** Catmull-Rom in even steps, so only the heights vary and the ribbon gzips to half the size of plain curves. */
function smoothPath(heights: number[]): string {
  let y = Math.round(heights[0]);
  let path = `M0 ${y}s`;
  for (let i = 1; i < heights.length; i++) {
    const control = heights[i] - ((heights[i + 1] ?? heights[i]) - heights[i - 1]) / 6;
    const end = Math.round(heights[i]);
    path += `${i > 1 ? ' ' : ''}2 ${Math.round(control) - y} 3 ${end - y}`;
    y = end;
  }
  return path.replaceAll(' -', '-');
}
