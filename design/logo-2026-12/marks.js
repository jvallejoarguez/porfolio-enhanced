// Every mark is the inner markup of a 96×96 SVG that inherits currentColor.

const TOP = 16;
const BOTTOM = 80;

/** Geometry shared by the ligature family. */
function parts({
  w = 14,
  stemX = 40,
  r = 13.5,
  vx = 0,
  apex = 63,
  right = 86,
}) {
  const hookY = BOTTOM - r - w / 2;
  const over = 30;
  const h = BOTTOM - TOP;
  const leftSlope = (apex - (stemX + vx)) / h;
  const rightSlope = (right - apex) / h;
  return {
    w,
    j: `M ${stemX - 2 * r} ${hookY} A ${r} ${r} 0 0 0 ${stemX} ${hookY} L ${stemX} ${TOP - over}`,
    left: `M ${stemX + vx - leftSlope * over} ${TOP - over} L ${apex + leftSlope * 8} ${BOTTOM + 8}`,
    rightArm: `M ${apex - rightSlope * 8} ${BOTTOM + 8} L ${right + rightSlope * over} ${TOP - over}`,
    v: `M ${stemX + vx - leftSlope * over} ${TOP - over} L ${apex} ${BOTTOM} L ${right + rightSlope * over} ${TOP - over}`,
    vLong: `M ${stemX + vx - leftSlope * over} ${TOP - over} L ${apex + leftSlope * 6} ${BOTTOM + 6} L ${right + rightSlope * over} ${TOP - over}`,
  };
}

const clip = (id) =>
  `<clipPath id="${id}"><rect x="0" y="${TOP}" width="96" height="${BOTTOM - TOP}"/></clipPath>`;

/** J and V as one weight, cut flat at the cap line and the base line. */
function ligature(id, options = {}) {
  const p = parts(options);
  return `<defs>${clip(id)}</defs>
  <g clip-path="url(#${id})" fill="none" stroke="currentColor" stroke-width="${p.w}" stroke-miterlimit="10">
    <path d="${p.j}"/><path d="${p.vLong}"/>
  </g>`;
}

/** The V's first arm slices the J's stem, leaving a hairline of space between the letters. */
function slit(id, { gap = 3.2, ...options } = {}) {
  const p = parts(options);
  return `<defs>${clip(id)}
    <mask id="${id}m"><rect width="96" height="96" fill="#fff"/><path d="${p.vLong}" fill="none" stroke="#000" stroke-width="${p.w + gap * 2}" stroke-miterlimit="10"/></mask>
  </defs>
  <g clip-path="url(#${id})" fill="none" stroke="currentColor" stroke-width="${p.w}" stroke-miterlimit="10">
    <path d="${p.j}" mask="url(#${id}m)"/><path d="${p.vLong}"/>
  </g>`;
}

/** A ribbon: the V's second arm folds back in front of the first. */
function fold(id, options = {}) {
  const p = parts(options);
  return `<defs>${clip(id)}</defs>
  <g clip-path="url(#${id})" fill="none" stroke="currentColor" stroke-width="${p.w}">
    <path d="${p.left}" opacity=".5"/><path d="${p.j}"/><path d="${p.rightArm}"/>
  </g>`;
}

/** The ligature followed by a block cursor. */
function cursor(id, options = {}) {
  const p = parts({ stemX: 34, apex: 55, right: 76, r: 12, w: 13, ...options });
  const size = 13;
  return `<defs>${clip(id)}</defs>
  <g clip-path="url(#${id})" fill="none" stroke="currentColor" stroke-width="${p.w}" stroke-miterlimit="10">
    <path d="${p.j}"/><path d="${p.vLong}"/>
  </g>
  <rect class="cursor-block" x="${96 - 6 - size}" y="${BOTTOM - size}" width="${size}" height="${size}" fill="var(--accent, #f2b84b)"/>`;
}

/** One continuous rounded line. */
function line(w = 9) {
  return `<path fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"
    d="M 14 58 A 12.5 12.5 0 0 0 39 58 L 39 20 L 62 76 L 84 20"/>`;
}

export const marks = [
  {
    name: '01 Ligature',
    note: 'The J’s stem and the V’s first arm leave from the same point on the cap line. One weight, flat cuts top and bottom.',
    body: ligature('a'),
  },
  {
    name: '02 Slit',
    note: 'The V’s first arm cuts through the J’s stem and leaves a hairline between them: two letters, one silhouette.',
    body: slit('b', { stemX: 41, vx: -3 }),
    pick: true,
  },
  {
    name: '03 Fold',
    note: 'A ribbon folded twice. The first arm of the V sits behind, so the mark has depth in one colour.',
    body: fold('c'),
  },
  {
    name: '04 Cursor',
    note: 'The ligature with a block cursor on the base line. The cursor takes the accent colour and can blink in the navigation.',
    body: cursor('d'),
  },
  {
    name: '05 Line',
    note: 'One rounded stroke from the hook of the J to the end of the V. Friendly, and draws itself well in animation.',
    body: line(),
  },
  {
    name: '06 Light',
    note: 'The ligature at a lighter weight, for large and quiet uses.',
    body: ligature('f', { w: 8, r: 12 }),
  },
];
