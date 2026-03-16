import { useEffect, useRef, useMemo } from 'react';

type V3 = readonly [number, number, number];

const PI2 = Math.PI * 2;
const cos = Math.cos, sin = Math.sin;

// ── Flask profile: normalized radius at height t ∈ [0,1] ─────────────────────
function flaskR(t: number): number {
  if (t < 0.07) return sin((t / 0.07) * Math.PI * 0.5);       // rounded bottom
  if (t < 0.68) return 1.0;                                     // body
  if (t < 0.83) return 1.0 - ((t - 0.68) / 0.15) * 0.43;     // shoulder
  return 0.57 - ((t - 0.83) / 0.17) * 0.28;                   // neck + mouth
}

function genFlask(n: number, ox = 0): V3[] {
  const H = 5.2, R = 1.25;
  const pts: V3[] = [];
  for (let i = 0; i < n; i++) {
    const t = Math.random();
    const θ = Math.random() * PI2;
    const r = flaskR(t) * R;
    pts.push([ox + r * cos(θ), t * H - H * 0.5, r * sin(θ)]);
  }
  // Bottom disc
  const disc = (n * 0.06) | 0;
  for (let i = 0; i < disc; i++) {
    const r = Math.sqrt(Math.random()) * R * 0.07; // bottom is nearly closed
    const θ = Math.random() * PI2;
    pts.push([ox + r * cos(θ), -H * 0.5, r * sin(θ)]);
  }
  return pts;
}

// ── Box (IKEA Tupperware) ─────────────────────────────────────────────────────
function genBox(n: number): V3[] {
  const W = 5.5, D = 3.0, H = 1.5;
  const pts: V3[] = [];

  const surfN = (n * 0.7) | 0;
  const area = 2 * (W * D + W * H + D * H);
  const add = (k: number, fn: () => V3) => { for (let i = 0; i < k; i++) pts.push(fn()); };

  add((surfN * W * D / area) | 0, () => [(Math.random() - 0.5) * W,  H / 2,  (Math.random() - 0.5) * D]);
  add((surfN * W * D / area) | 0, () => [(Math.random() - 0.5) * W, -H / 2,  (Math.random() - 0.5) * D]);
  add((surfN * W * H / area) | 0, () => [(Math.random() - 0.5) * W,  (Math.random() - 0.5) * H,  D / 2]);
  add((surfN * W * H / area) | 0, () => [(Math.random() - 0.5) * W,  (Math.random() - 0.5) * H, -D / 2]);
  add((surfN * D * H / area) | 0, () => [ W / 2, (Math.random() - 0.5) * H, (Math.random() - 0.5) * D]);
  add((surfN * D * H / area) | 0, () => [-W / 2, (Math.random() - 0.5) * H, (Math.random() - 0.5) * D]);

  // Edges (denser for crispness)
  const corners: V3[] = [
    [ W/2, H/2, D/2], [ W/2, H/2,-D/2], [-W/2, H/2, D/2], [-W/2, H/2,-D/2],
    [ W/2,-H/2, D/2], [ W/2,-H/2,-D/2], [-W/2,-H/2, D/2], [-W/2,-H/2,-D/2],
  ];
  const edges: [number, number][] = [
    [0,1],[0,2],[1,3],[2,3], [4,5],[4,6],[5,7],[6,7], [0,4],[1,5],[2,6],[3,7],
  ];
  const eps = ((n - pts.length) / 12) | 0;
  for (const [ai, bi] of edges) {
    const a = corners[ai], b = corners[bi];
    for (let i = 0; i < eps; i++) {
      const t = Math.random();
      pts.push([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t]);
    }
  }
  return pts;
}

// ── 3D transforms ─────────────────────────────────────────────────────────────
function ry([x, y, z]: V3, a: number): V3 {
  return [x * cos(a) + z * sin(a), y, -x * sin(a) + z * cos(a)];
}
function rx([x, y, z]: V3, a: number): V3 {
  return [x, y * cos(a) - z * sin(a), y * sin(a) + z * cos(a)];
}

// ── Component ─────────────────────────────────────────────────────────────────
interface Props {
  mode: 'gel' | 'drink-mix';
  flaskCount: number;
}

export function FlaskViz3D({ mode, flaskCount }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);

  const pts = useMemo<V3[]>(() => {
    if (mode === 'drink-mix') return genBox(720);
    const n = Math.max(1, Math.min(3, flaskCount));
    if (n === 1) return genFlask(660);
    if (n === 2) return [...genFlask(360, -1.85), ...genFlask(360, 1.85)];
    return [...genFlask(240, -3.5), ...genFlask(240, 0), ...genFlask(240, 3.5)];
  }, [mode, flaskCount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const W = canvas.width, H = canvas.height;
    const SCALE = mode === 'drink-mix' ? 20 : 27;
    const TILT = 0.38;
    const FOV = 330;
    let angle = 0.7;

    function frame() {
      ctx.clearRect(0, 0, W, H);
      angle += 0.003;

      const proj = pts.map((p) => {
        const r = rx(ry(p, angle), TILT);
        const f = FOV / (FOV + r[2] * SCALE);
        return { x: W / 2 + r[0] * SCALE * f, y: H / 2 - r[1] * SCALE * f, z: r[2] };
      });

      proj.sort((a, b) => a.z - b.z);

      const zMin = proj[0]?.z ?? -1;
      const zRange = ((proj[proj.length - 1]?.z ?? 1) - zMin) || 1;

      for (const { x, y, z } of proj) {
        const d = (z - zMin) / zRange; // 0 = back, 1 = front
        ctx.beginPath();
        ctx.arc(x, y, 0.65 + d * 1.35, 0, PI2);
        ctx.fillStyle = `rgba(0,0,0,${(0.08 + d * 0.78).toFixed(2)})`;
        ctx.fill();
      }

      rafRef.current = requestAnimationFrame(frame);
    }

    frame();
    return () => cancelAnimationFrame(rafRef.current);
  }, [pts, mode]);

  return (
    <canvas
      ref={canvasRef}
      width={192}
      height={214}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    />
  );
}
