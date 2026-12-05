import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { MARK_PATH } from './store';

// Shapes, textures and the studio lighting the hardware is built from.

/** Traces a rectangle with rounded corners, centred on the origin. */
export function roundedRect<T extends THREE.Path>(
  target: T,
  width: number,
  height: number,
  radius: number,
): T {
  const w = width / 2;
  const h = height / 2;
  const r = Math.min(radius, w, h);
  target.moveTo(-w + r, -h);
  target.lineTo(w - r, -h);
  target.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
  target.lineTo(w, h - r);
  target.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
  target.lineTo(-w + r, h);
  target.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
  target.lineTo(-w, -h + r);
  target.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
  return target;
}

interface SlabOptions {
  /** Width of the chamfer that runs round both faces. */
  bevel?: number;
  /** Lay it down, so the thickness runs along y. */
  flat?: boolean;
  /** Cut this outline out of the middle. */
  hole?: THREE.Path;
}

/**
 * A plate with rounded corners and chamfered edges, centred on the origin:
 * the shape most of the hardware is made of. It stands in the x-y plane and
 * is `depth` thick unless `flat` lays it down.
 */
export function slab(
  width: number,
  height: number,
  depth: number,
  radius: number,
  { bevel = 0.006, flat = false, hole }: SlabOptions = {},
): THREE.BufferGeometry {
  const b = Math.max(Math.min(bevel, depth / 2 - 0.0004), 0);
  const shape = roundedRect(
    new THREE.Shape(),
    width - b * 2,
    height - b * 2,
    Math.max(radius - b, 0.001),
  );
  if (hole) shape.holes.push(hole);
  const extruded = new THREE.ExtrudeGeometry(shape, {
    depth: depth - b * 2,
    bevelEnabled: b > 0,
    bevelSize: b,
    bevelThickness: b,
    bevelSegments: 2,
    curveSegments: 14,
  });
  extruded.translate(0, 0, -(depth / 2 - b));
  // Smooth round the corners but keep the chamfers and the faces crisp.
  const geometry = toCreasedNormals(extruded, 0.3);
  extruded.dispose();
  if (flat) geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** A disc with a chamfered rim, standing on y = 0. */
export function disc(
  radius: number,
  height: number,
  chamfer = 0.006,
  segments = 48,
): THREE.BufferGeometry {
  const c = Math.min(chamfer, height / 2, radius / 2);
  const lathe = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(radius - c, 0),
      new THREE.Vector2(radius, c),
      new THREE.Vector2(radius, height - c),
      new THREE.Vector2(radius - c, height),
      new THREE.Vector2(0, height),
    ],
    segments,
  );
  const geometry = toCreasedNormals(lathe, 0.3);
  lathe.dispose();
  return geometry;
}

// How rough a surface is taken to be when it mirrors one of the lights.
const LIGHT_ROUGHNESS = '0.62';

/**
 * Makes a material treat the scene's lights as soft boxes, not points. A
 * point of light mirrored in a chamfer a fraction of a pixel wide is a glint
 * many times brighter than white, which comes and goes as the camera moves.
 * So the lights are reflected as if the surface were rougher, which spreads
 * each glint out, and nothing is drawn brighter than `cap`. Reflections of
 * the studio itself keep the material's own roughness.
 */
export function soften<T extends THREE.MeshStandardMaterial>(
  material: T,
  cap = 1.8,
): T {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <lights_fragment_begin>',
        `float ownRoughness = material.roughness;
        material.roughness = max( ownRoughness, ${LIGHT_ROUGHNESS} );
        #include <lights_fragment_begin>
        material.roughness = ownRoughness;
        material.dfg = texture2D( dfgLUT, vec2( ownRoughness, dotNVms ) ).rg;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        gl_FragColor.rgb = min( gl_FragColor.rgb, vec3( ${cap.toFixed(2)} ) );`,
      );
  };
  material.customProgramCacheKey = () => `soft-${cap}`;
  return material;
}

/**
 * A path on the table through the given (x, z) points: straight runs joined
 * by rounded corners, like a trace on a circuit board.
 */
export function trace(
  points: [x: number, z: number][],
  y: number,
  radius: number,
): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  const corner = points.map(([x, z]) => new THREE.Vector3(x, y, z));
  let from = corner[0];
  for (let i = 1; i < corner.length; i++) {
    const here = corner[i];
    const next = corner[i + 1];
    if (!next) {
      path.add(new THREE.LineCurve3(from, here));
      break;
    }
    const before = here.clone().sub(from);
    const after = next.clone().sub(here);
    const r = Math.min(radius, before.length() / 2, after.length() / 2);
    const enter = here.clone().addScaledVector(before.normalize(), -r);
    const leave = here.clone().addScaledVector(after.normalize(), r);
    path.add(new THREE.LineCurve3(from, enter));
    path.add(new THREE.QuadraticBezierCurve3(enter, here, leave));
    from = leave;
  }
  return path;
}

/** A flat strip of the given width laid along a curve on the table. */
export function ribbon(
  curve: THREE.Curve<THREE.Vector3>,
  width: number,
  segments = 96,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, point);
    curve.getTangentAt(t, tangent);
    const length = Math.hypot(tangent.x, tangent.z) || 1;
    const x = ((-tangent.z / length) * width) / 2;
    const z = ((tangent.x / length) * width) / 2;
    positions.push(point.x - x, point.y, point.z - z);
    positions.push(point.x + x, point.y, point.z + z);
    uvs.push(t, 0, t, 1);
    if (i < segments) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

/** The JV mark, `size` across its 96-unit square, centred, facing +z. */
export function markGeometry(size: number): THREE.BufferGeometry {
  const shapes = new SVGLoader()
    .parse(
      `<svg xmlns="http://www.w3.org/2000/svg"><path d="${MARK_PATH}"/></svg>`,
    )
    .paths.flatMap((path) => SVGLoader.createShapes(path));
  const geometry = new THREE.ShapeGeometry(shapes, 24);
  // SVG space runs y-down: centre it, then flip and shrink it.
  geometry.translate(-48, -48, 0);
  geometry.scale(size / 96, -size / 96, 1);
  return geometry;
}

/** A small repeatable random source, so the textures look the same each visit. */
function random(seed: number) {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(width: number, height: number) {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return { element, context: element.getContext('2d')! };
}

function texture(element: HTMLCanvasElement, color = true) {
  const map = new THREE.CanvasTexture(element);
  if (color) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Dark oak for the table: long straight grain, drawn once. */
export function oakTexture(): THREE.CanvasTexture {
  const { element, context: c } = canvas(2048, 1024);
  const next = random(7);
  c.fillStyle = '#3a2c22';
  c.fillRect(0, 0, 2048, 1024);
  // Broad bands of lighter and darker boards first, then the fine grain.
  for (let i = 0; i < 26; i++) {
    const y = next() * 1024;
    const band = c.createLinearGradient(0, y - 40, 0, y + 40);
    const tone = next() > 0.5 ? '255, 214, 170' : '0, 0, 0';
    band.addColorStop(0, `rgba(${tone}, 0)`);
    band.addColorStop(0.5, `rgba(${tone}, ${0.03 + next() * 0.05})`);
    band.addColorStop(1, `rgba(${tone}, 0)`);
    c.fillStyle = band;
    c.fillRect(0, y - 40, 2048, 80);
  }
  for (let i = 0; i < 900; i++) {
    const y = next() * 1024;
    const sway = 1 + next() * 5;
    const length = 300 + next() * 1700;
    const start = next() * (2048 - length * 0.4) - length * 0.3;
    const phase = next() * Math.PI * 2;
    c.strokeStyle =
      next() > 0.45
        ? `rgba(0, 0, 0, ${0.05 + next() * 0.16})`
        : `rgba(255, 220, 180, ${0.02 + next() * 0.06})`;
    c.lineWidth = 0.6 + next() * 1.4;
    c.beginPath();
    for (let x = 0; x <= length; x += 48) {
      const wave = Math.sin(phase + (start + x) * 0.004) * sway;
      if (x === 0) c.moveTo(start + x, y + wave);
      else c.lineTo(start + x, y + wave);
    }
    c.stroke();
  }
  const map = texture(element);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

/**
 * The legends printed on a keyboard, as a transparent sheet to lay over the
 * key tops. `keys` are [x, z, width, depth] in key units, as in computer.ts.
 */
export function legendTexture(
  keys: readonly (readonly number[])[],
  columns: number,
  rows: number,
  ink: string,
): THREE.CanvasTexture {
  const unit = 2048 / columns;
  const { element, context: c } = canvas(2048, Math.round(rows * unit));
  const labels = [
    ...'esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 ⏻'.split(' '),
    ...'` 1 2 3 4 5 6 7 8 9 0 - = ⌫'.split(' '),
    ...'⇥ Q W E R T Y U I O P [ ] \\'.split(' '),
    ..."⇪ A S D F G H J K L ; ' ⏎".split(' '),
    ...'⇧ Z X C V B N M , . / ⇧'.split(' '),
    ...'fn ⌃ ⌥ ⌘  ⌘ ⌥'.split(' '),
    ...'◀ ▲ ▼ ▶'.split(' '),
  ];
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  keys.forEach(([x, z, , depth], index) => {
    const label = labels[index];
    if (!label) return;
    const small = label.length > 1 || depth < 1 || /[^A-Z0-9]/.test(label);
    c.font = `500 ${Math.round(unit * (small ? 0.24 : 0.34))}px -apple-system, "Inter Variable", "Segoe UI", sans-serif`;
    c.fillText(label, x * unit, z * unit + unit * 0.02);
  });
  return texture(element);
}

/** A soft diagonal highlight, the kind a window leaves on a sheet of glass. */
export function sheenTexture(): THREE.CanvasTexture {
  const { element, context: c } = canvas(256, 256);
  const glare = c.createLinearGradient(0, 0, 256, 200);
  glare.addColorStop(0, 'rgba(255, 255, 255, 0.11)');
  glare.addColorStop(0.42, 'rgba(255, 255, 255, 0.035)');
  glare.addColorStop(0.44, 'rgba(255, 255, 255, 0)');
  glare.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.fillStyle = glare;
  c.fillRect(0, 0, 256, 256);
  return texture(element);
}

/**
 * The back wall, painted with the light that falls on it: a soft pool from
 * above, and late sun through a window somewhere off to the left.
 * `width` and `height` are the wall's size; the window is placed in the
 * same units, measured from the wall's bottom left corner.
 */
export function wallTexture(
  width: number,
  height: number,
): THREE.CanvasTexture {
  const { element, context: c } = canvas(2048, 1024);
  const sx = 2048 / width;
  const sy = 1024 / height;
  c.fillStyle = '#09090b';
  c.fillRect(0, 0, 2048, 1024);

  const pool = c.createRadialGradient(1060, 560, 30, 1060, 560, 900);
  pool.addColorStop(0, 'rgba(196, 204, 226, 0.26)');
  pool.addColorStop(0.5, 'rgba(150, 158, 184, 0.1)');
  pool.addColorStop(1, 'rgba(120, 126, 150, 0)');
  c.fillStyle = pool;
  c.fillRect(0, 0, 2048, 1024);

  // The window: four panes, leaning with the angle of the sun. Each is
  // stamped many times a little apart, which is what softens its edges.
  const sun = canvas(1024, 512);
  const k = 0.5;
  const p = sun.context;
  p.globalCompositeOperation = 'lighter';
  p.fillStyle = 'rgba(255, 255, 255, 0.0205)';
  const left = 19.5;
  const bottom = 5.2;
  const pane = [3.1, 3.3];
  const gap = 0.42;
  const lean = 0.42;
  for (let i = 0; i < 49; i++) {
    const dx = ((i % 7) - 3) * 2.6;
    const dy = (Math.floor(i / 7) - 3) * 2.6;
    for (let column = 0; column < 2; column++) {
      for (let row = 0; row < 2; row++) {
        const x = left + column * (pane[0] + gap);
        const y = bottom + row * (pane[1] + gap);
        const corner = (px: number, py: number): [number, number] => [
          (px + (py - bottom) * lean) * sx * k + dx,
          (height - py) * sy * k + dy,
        ];
        p.beginPath();
        p.moveTo(...corner(x, y));
        p.lineTo(...corner(x + pane[0], y));
        p.lineTo(...corner(x + pane[0], y + pane[1]));
        p.lineTo(...corner(x, y + pane[1]));
        p.fill();
      }
    }
  }
  // Tint it the colour of late sun, then lay it on the wall.
  p.globalCompositeOperation = 'source-in';
  p.fillStyle = '#ffd2a3';
  p.fillRect(0, 0, 1024, 512);
  c.globalAlpha = 0.2;
  c.globalCompositeOperation = 'lighter';
  c.imageSmoothingQuality = 'high';
  c.drawImage(sun.element, 0, 0, 2048, 1024);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';

  // Towards the floor and the far ends the wall falls into shadow.
  const shade = c.createLinearGradient(0, 560, 0, 1024);
  shade.addColorStop(0, 'rgba(5, 5, 7, 0)');
  shade.addColorStop(0.75, 'rgba(5, 5, 7, 0.86)');
  shade.addColorStop(1, 'rgba(5, 5, 7, 0.94)');
  c.fillStyle = shade;
  c.fillRect(0, 560, 2048, 464);
  return texture(element);
}

/** Rows of round holes: the vent across the back of the studio box. */
export function ventTexture(width: number, height: number) {
  const w = 1024;
  const h = Math.round((height / width) * w);
  const { element, context: c } = canvas(w, h);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, w, h);
  const pitch = w / 40;
  const rise = pitch * 0.866;
  const rows = Math.floor(h / rise);
  for (let row = 0; row < rows; row++) {
    const y = (h - (rows - 1) * rise) / 2 + row * rise;
    const count = row % 2 ? 39 : 40;
    for (let i = 0; i < count; i++) {
      const x = (w - (count - 1) * pitch) / 2 + i * pitch;
      c.fillStyle = '#050506';
      c.beginPath();
      c.arc(x, y, pitch * 0.3, 0, Math.PI * 2);
      c.fill();
    }
  }
  return texture(element);
}

/**
 * What the metal and glass reflect: a dark studio with a few large soft
 * lights, which is what gives the edges their long, even highlights.
 */
export function studioEnvironment(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const geometry = new THREE.PlaneGeometry(1, 1);
  const materials: THREE.Material[] = [];

  const room = new THREE.Mesh(
    new THREE.BoxGeometry(60, 30, 60),
    new THREE.MeshBasicMaterial({ color: '#060607', side: THREE.BackSide }),
  );
  materials.push(room.material);
  scene.add(room);

  const softbox = (
    size: [number, number],
    at: [number, number, number],
    power: number,
    tint = '#ffffff',
  ) => {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.color.set(tint).multiplyScalar(power);
    materials.push(material);
    const panel = new THREE.Mesh(geometry, material);
    panel.scale.set(size[0], size[1], 1);
    panel.position.set(at[0], at[1], at[2]);
    panel.lookAt(0, 1, 0);
    scene.add(panel);
  };

  softbox([16, 9], [-2, 13, 5], 4.2, '#fff6ea'); // overhead key
  softbox([3, 14], [-15, 5, 6], 5); // tall strip on the left
  softbox([3, 14], [15, 6, 2], 4, '#e6eeff'); // tall strip on the right
  softbox([18, 2.5], [0, 7, -14], 1.1, '#e6eeff'); // rim from behind
  softbox([10, 6], [3, 4, 18], 1.2); // weak fill from the camera side

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.035);
  pmrem.dispose();
  geometry.dispose();
  room.geometry.dispose();
  materials.forEach((material) => material.dispose());
  return target;
}
