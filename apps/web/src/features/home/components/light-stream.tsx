import { useId } from "react";

/**
 * "Stream behind the glass": a fan of thin bezier strands sweeping up-right with
 * travelling lime highlights. Pure SVG + CSS, no WebGL, no JS.
 *
 * Cost control (measured, not guessed):
 *  - Two stacked SVGs. The static one holds the blurred glow and strands and is
 *    painted once. Only the sparks SVG animates, and it has no filter, so a frame
 *    repaints plain strokes rather than re-running a Gaussian blur.
 *  - Sparks animate in steps (~24 fps) and are fewer than the strands.
 *  - Below md the glow pass and half the strands are dropped; below lg the sparks
 *    are dropped too (phones and tablets get a still image). Under
 *    prefers-reduced-motion the animation is disabled globally as well.
 */
const STRANDS = Array.from({ length: 22 }, (_, i) => {
  const t = i / 21;
  const x0 = 40 + t * 180;
  const d = [`M ${x0} 860`, `C ${420 + t * 60} ${720 - t * 90}`, `${560 + t * 40} ${380 + t * 120}`, `${1260} ${90 + t * 260}`].join(" ");
  return { d, t, i };
});

const SPARKS = STRANDS.filter((s) => s.i % 4 === 0);
const svgProps = {
  viewBox: "0 0 1200 800",
  preserveAspectRatio: "xMidYMid slice",
  "aria-hidden": true,
  className: "absolute inset-0 h-full w-full",
} as const;

export function LightStream({ className = "" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const strand = `ls-strand-${uid}`;
  const spark = `ls-spark-${uid}`;
  const core = `ls-core-${uid}`;
  const glow = `ls-glow-${uid}`;

  return (
    <div aria-hidden className={`pointer-events-none ${className}`}>
      <svg {...svgProps}>
        <defs>
          <linearGradient id={strand} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#c6f115" stopOpacity="0" />
            <stop offset="0.35" stopColor="#c6f115" stopOpacity="0.55" />
            <stop offset="0.7" stopColor="#7dd3c0" stopOpacity="0.35" />
            <stop offset="1" stopColor="#c6f115" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={core} cx="0.42" cy="0.68" r="0.45">
            <stop offset="0" stopColor="#c6f115" stopOpacity="0.22" />
            <stop offset="0.5" stopColor="#c6f115" stopOpacity="0.05" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <filter id={glow} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>

        <rect width="1200" height="800" fill={`url(#${core})`} />

        <g filter={`url(#${glow})`} opacity="0.7" className="max-md:hidden">
          {STRANDS.filter((s) => s.i % 3 === 0).map((s) => (
            <path key={`g${s.i}`} d={s.d} fill="none" stroke={`url(#${strand})`} strokeWidth={3} />
          ))}
        </g>

        <g>
          {STRANDS.map((s) => (
            <path
              key={s.i}
              d={s.d}
              fill="none"
              stroke={`url(#${strand})`}
              strokeWidth={0.6 + (1 - Math.abs(s.t - 0.5) * 2) * 0.9}
              opacity={0.35 + (1 - Math.abs(s.t - 0.5) * 2) * 0.5}
              className={s.i % 2 ? "max-md:hidden" : undefined}
            />
          ))}
        </g>
      </svg>

      <svg {...svgProps} className="spark-layer absolute inset-0 h-full w-full max-lg:hidden">
        <defs>
          <linearGradient id={spark} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#f4ffd6" />
            <stop offset="1" stopColor="#c6f115" />
          </linearGradient>
        </defs>
        {SPARKS.map((s) => (
          <path
            key={`s${s.i}`}
            d={s.d}
            fill="none"
            stroke={`url(#${spark})`}
            strokeWidth={1.4}
            strokeLinecap="round"
            strokeDasharray="70 930"
            className="animate-stream"
            style={{
              animationDuration: `${5 + (s.i % 5) * 0.9}s`,
              animationDelay: `${-(s.i * 0.37)}s`,
              animationTimingFunction: "steps(120)",
            }}
          />
        ))}
      </svg>
    </div>
  );
}
