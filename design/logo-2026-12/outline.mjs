// Turns the "Slit" construction into plain filled paths, so the mark needs
// no strokes, masks or clip paths wherever it is used.
// Usage: node design/logo-2026-12/outline.mjs [gap]
const W = 14;
const TOP = 16;
const BOTTOM = 80;
const R = 13.5;
const STEM = 41;
const V_LEFT = 38;
const APEX = 63;
const V_RIGHT = 86;

export function outline(gap = 3.2) {
  const h = BOTTOM - TOP;
  const half = W / 2;
  const n = (value) => Number(value.toFixed(2));

  // The V: two arms of equal weight, cut flat on the cap line and the base line.
  const ls = (APEX - V_LEFT) / h;
  const rs = (V_RIGHT - APEX) / h;
  const lh = half * Math.hypot(1, ls);
  const rh = half * Math.hypot(1, rs);
  const t = (V_RIGHT - rh - (V_LEFT + lh)) / (ls + rs);
  const v = [
    [V_LEFT - lh, TOP],
    [V_LEFT + lh, TOP],
    [V_LEFT + lh + ls * t, TOP + t],
    [V_RIGHT - rh, TOP],
    [V_RIGHT + rh, TOP],
    [APEX + rh, BOTTOM],
    [APEX - lh, BOTTOM],
  ];

  // The J: a hook and a stem, sliced by a line parallel to the V's first arm.
  const cy = BOTTOM - R - half;
  const cx = STEM - R;
  const outer = R + half;
  const inner = R - half;
  const cutAt = (y) => V_LEFT - lh - gap * Math.hypot(1, ls) + ls * (y - TOP);
  // Where the slice meets the stem's left edge, and the hook's outer curve.
  const tipY = TOP + (STEM - half - cutAt(TOP)) / ls;
  const a = 1 + ls * ls;
  const k = cutAt(cy) - cx;
  const b = 2 * k * ls;
  const c = k * k - outer * outer;
  const u = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  const meet = [cutAt(cy + u), cy + u];

  // Centre the whole mark in the 96-unit square.
  const shift = 48 - (cx - outer + V_RIGHT + rh) / 2;
  const p = ([x, y]) => `${n(x + shift)} ${n(y)}`;

  const j =
    `M${p([cx - outer, cy])}A${outer} ${outer} 0 0 0 ${p(meet)}` +
    `L${p([STEM - half, tipY])}V${n(cy)}A${inner} ${inner} 0 0 1 ${p([cx - inner, cy])}Z`;
  const vee = `M${v.map(p).join('L')}Z`;
  return `${j}${vee}`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(outline(Number(process.argv[2] ?? 3.2)));
}
