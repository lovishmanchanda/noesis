const W = 360;
const H = 280;
const PAD = { l: 48, r: 12, t: 12, b: 34 };

const nice = (v: number): string =>
  Math.abs(v) >= 1000 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);

/** Actual values against the model's predictions. Points on the diagonal were predicted exactly. */
export function Scatter({
  actual,
  predicted,
  label,
}: {
  actual: number[];
  predicted: number[];
  label: string;
}) {
  if (actual.length === 0) return null;
  const all = [...actual, ...predicted];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const pad = (hi - lo) * 0.04;
  lo -= pad;
  hi += pad;
  const sx = (v: number): number => PAD.l + ((v - lo) / (hi - lo)) * (W - PAD.l - PAD.r);
  const sy = (v: number): number => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad];
  return (
    <figure className="chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={label}
        preserveAspectRatio="xMidYMid meet"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={sy(t)} y2={sy(t)} className="grid" />
            <text x={PAD.l - 6} y={sy(t) + 4} textAnchor="end" className="axis">
              {nice(t)}
            </text>
            <text x={sx(t)} y={H - 18} textAnchor="middle" className="axis">
              {nice(t)}
            </text>
          </g>
        ))}
        <line x1={sx(lo)} y1={sy(lo)} x2={sx(hi)} y2={sy(hi)} className="ideal" />
        {actual.map((a, i) => (
          <circle key={i} cx={sx(a)} cy={sy(predicted[i] as number)} r={2.4} className="dot" />
        ))}
        <text x={(PAD.l + W - PAD.r) / 2} y={H - 3} textAnchor="middle" className="axis">
          actual
        </text>
        <text transform={`translate(11 ${H / 2}) rotate(-90)`} textAnchor="middle" className="axis">
          predicted
        </text>
      </svg>
      <figcaption>
        <span className="legend train">Rows</span>
        <span className="muted small">The line is a perfect prediction.</span>
      </figcaption>
    </figure>
  );
}
