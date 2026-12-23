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

/**
 * The legends printed on a keyboard, as a transparent sheet to lay over the
 * key tops. `keys` are [x, z, width, depth] in key units, left to right, row by row.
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
    c.font = `500 ${Math.round(unit * (small ? 0.24 : 0.34))}px Archivo, sans-serif`;
    c.fillText(label, x * unit, z * unit + unit * 0.02);
  });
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

/** Lowers the resolution, then calls `last`, while frames keep coming in late. */
export function pace(
  renderer: THREE.WebGLRenderer,
  resize: () => void,
  last: () => void,
) {
  let frames = 0;
  let sum = 0;
  let slow = 0;
  let lean = false;
  return (dt: number) => {
    if (dt > 0.25) return;
    frames += 1;
    sum += dt;
    if (sum < 0.6) return;
    slow = frames / sum < 50 ? slow + 1 : 0;
    frames = sum = 0;
    if (slow < 3) return;
    slow = 0;
    const ratio = renderer.getPixelRatio();
    if (ratio > 1) {
      renderer.setPixelRatio(Math.max(1, ratio - 0.35));
      resize();
    } else if (!lean) {
      lean = true;
      last();
    }
  };
}
