import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  disc,
  legendTexture,
  markGeometry,
  oakTexture,
  ribbon,
  sheenTexture,
  slab,
  soften,
  trace,
  ventTexture,
  wallTexture,
} from './kit';

// The studio is built here from code: a room, an oak table, and on it a
// display with its keyboard and trackpad, a laptop, a small studio box that
// plays the server, and four phones on stands. Scene.tsx animates the parts
// this returns; nothing here moves on its own.

type Vec3 = [number, number, number];
type Screen = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

export interface Phone {
  group: THREE.Group;
  screen: Screen;
}

export interface Studio {
  root: THREE.Group;
  /** The laptop's lid. Rotate around x: LID_OPEN to LID_SHUT. */
  lid: THREE.Group;
  display: Screen;
  laptop: Screen;
  phones: Phone[];
  /** The highlight on the glass of every screen. */
  sheen: THREE.MeshBasicMaterial;
  /** The lines on the table from the studio box to the phones. */
  links: THREE.ShaderMaterial;
  /** The lines themselves, hidden while they carry nothing. */
  wires: THREE.Group;
  /** The mark on top of the studio box; its emissive colour lights it. */
  mark: THREE.MeshStandardMaterial;
  /** The status light on the front of the studio box. */
  led: THREE.MeshBasicMaterial;
  /** Named points the page pins labels to. */
  anchors: Record<string, THREE.Object3D>;
  parts: number;
  dispose: () => void;
}

export const LID_OPEN = -0.3;
export const LID_SHUT = Math.PI / 2;

// Where things stand on the table, whose top is y = 0.
const DESK = { x: 0.3, z: 0.25, width: 13.4, depth: 5.4, thick: 0.3 };
const FLOOR = -4.1;
const WALL = { z: -6.5, width: 64, height: 26 };
const BOX: Vec3 = [3.1, 0, 0];
const BOX_YAW = -0.25;

// A compact keyboard, row by row, as key widths in units of one key. The
// arrow keys are added after the bottom row.
const KEY_ROWS = [
  [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
  [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.75],
  [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
  [1, 1, 1, 1.25, 5, 1.25, 1],
];
const KEY_COLUMNS = 14.5;
const KEYS: [x: number, z: number, width: number, depth: number][] = [
  ...KEY_ROWS.flatMap((row, r) => {
    let x = 0;
    return row.map((width) => {
      x += width;
      return [x - width / 2, r + 0.5, width, 1] as [
        number,
        number,
        number,
        number,
      ];
    });
  }),
  [12, 5.75, 1, 0.5],
  [13, 5.25, 1, 0.5],
  [13, 5.75, 1, 0.5],
  [14, 5.75, 1, 0.5],
];

export function buildStudio(): Studio {
  const root = new THREE.Group();
  const anchors: Studio['anchors'] = {};
  const textures: THREE.Texture[] = [];

  const metal = (color: string, roughness: number) =>
    soften(new THREE.MeshStandardMaterial({ color, roughness, metalness: 1 }));
  const matte = (color: string, roughness: number, metalness = 0) =>
    soften(new THREE.MeshStandardMaterial({ color, roughness, metalness }));

  const silver = metal('#c4c5c8', 0.36);
  const polished = metal('#eeeef0', 0.12);
  const titanium = metal('#8f9094', 0.26);
  const graphite = metal('#2b2b2e', 0.42);
  const black = matte('#0a0a0b', 0.55, 0.2);
  const rubber = matte('#070708', 0.9);
  const keyDark = matte('#0d0d0e', 0.5);
  const keyLight = matte('#e4e4e6', 0.55);
  const glassDark = matte('#020203', 0.06);
  const glassLight = matte('#d5d6d9', 0.2);
  let parts = 0;
  const mesh = (
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    at: Vec3 = [0, 0, 0],
    shadow = true,
  ) => {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(at[0], at[1], at[2]);
    object.castShadow = shadow;
    object.receiveShadow = true;
    parent.add(object);
    parts += 1;
    return object;
  };

  const box = (
    parent: THREE.Object3D,
    size: Vec3,
    at: Vec3,
    material: THREE.Material,
    radius = 0,
  ) =>
    mesh(
      parent,
      radius
        ? new RoundedBoxGeometry(size[0], size[1], size[2], 3, radius)
        : new THREE.BoxGeometry(size[0], size[1], size[2]),
      material,
      at,
    );

  const group = (parent: THREE.Object3D, at: Vec3, yaw = 0) => {
    const object = new THREE.Group();
    object.position.set(at[0], at[1], at[2]);
    object.rotation.y = yaw;
    parent.add(object);
    return object;
  };

  const anchor = (parent: THREE.Object3D, name: string, at: Vec3) => {
    const point = new THREE.Object3D();
    point.position.set(at[0], at[1], at[2]);
    parent.add(point);
    anchors[name] = point;
  };

  // A faint diagonal highlight laid over every screen, so it reads as glass.
  const glare = sheenTexture();
  textures.push(glare);
  const sheen = new THREE.MeshBasicMaterial({
    map: glare,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  /** A lit screen under its glass, facing +z. */
  const screen = (
    parent: THREE.Object3D,
    width: number,
    height: number,
    at: Vec3,
  ): Screen => {
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ color: '#000' }),
    );
    face.position.set(at[0], at[1], at[2]);
    parent.add(face);
    const pane = new THREE.Mesh(face.geometry, sheen);
    pane.position.set(at[0], at[1], at[2] + 0.0006);
    pane.renderOrder = 2;
    parent.add(pane);
    parts += 2;
    return face;
  };

  /** The keys of one keyboard, centred on its origin and lying in x-z. */
  const keys = (
    parent: THREE.Object3D,
    pitch: number,
    height: number,
    material: THREE.Material,
    ink: string,
    at: Vec3,
  ) => {
    const cap = pitch * 0.87;
    const caps = new THREE.InstancedMesh(
      new RoundedBoxGeometry(cap, height, cap, 2, Math.min(height, cap) * 0.3),
      material,
      KEYS.length,
    );
    const matrix = new THREE.Matrix4();
    const gap = pitch - cap;
    KEYS.forEach(([x, z, width, depth], index) => {
      matrix.makeScale(
        (width * pitch - gap) / cap,
        1,
        (depth * pitch - gap) / cap,
      );
      matrix.setPosition(
        (x - KEY_COLUMNS / 2) * pitch,
        0,
        (z - KEY_ROWS.length / 2) * pitch,
      );
      caps.setMatrixAt(index, matrix);
    });
    caps.position.set(at[0], at[1], at[2]);
    caps.castShadow = true;
    caps.receiveShadow = true;
    parent.add(caps);
    parts += KEYS.length;

    // The legends: one transparent sheet resting on the key tops.
    const print = legendTexture(KEYS, KEY_COLUMNS, KEY_ROWS.length, ink);
    textures.push(print);
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(KEY_COLUMNS * pitch, KEY_ROWS.length * pitch),
      soften(
        new THREE.MeshStandardMaterial({
          map: print,
          transparent: true,
          depthWrite: false,
          roughness: 0.6,
        }),
      ),
    );
    sheet.rotation.x = -Math.PI / 2;
    sheet.position.set(at[0], at[1] + height / 2 + 0.0008, at[2]);
    sheet.receiveShadow = true;
    parent.add(sheet);
    parts += 1;
  };

  // ── The room ────────────────────────────────────────────────────────────
  const oak = oakTexture();
  oak.wrapS = oak.wrapT = THREE.MirroredRepeatWrapping;
  oak.repeat.set(1 / 5.5, 1 / 2.6);
  textures.push(oak);
  const wood = soften(
    new THREE.MeshStandardMaterial({
      map: oak,
      roughness: 0.56,
      metalness: 0,
      envMapIntensity: 0.5,
    }),
  );
  const top = mesh(
    root,
    slab(DESK.width, DESK.depth, DESK.thick, 0.05, {
      flat: true,
      bevel: 0.014,
    }),
    wood,
    [DESK.x, -DESK.thick / 2, DESK.z],
  );
  top.castShadow = true;
  const leg = FLOOR + DESK.thick;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(
        root,
        [0.34, -leg, 0.34],
        [
          DESK.x + sx * (DESK.width / 2 - 0.17),
          -DESK.thick + leg / 2,
          DESK.z + sz * (DESK.depth / 2 - 0.17),
        ],
        wood,
        0.012,
      );
    }
  }

  const floor = mesh(
    root,
    new THREE.PlaneGeometry(90, 60),
    // Lambert: no sheen, which at a low angle would turn the floor grey.
    new THREE.MeshLambertMaterial({ color: '#0a0a0b' }),
    [0, FLOOR, 6],
    false,
  );
  floor.rotation.x = -Math.PI / 2;

  const paint = wallTexture(WALL.width, WALL.height);
  textures.push(paint);
  const wall = mesh(
    root,
    new THREE.PlaneGeometry(WALL.width, WALL.height),
    new THREE.MeshBasicMaterial({ map: paint }),
    [0, FLOOR + WALL.height / 2, WALL.z],
    false,
  );
  wall.receiveShadow = false;

  // ── Display ─────────────────────────────────────────────────────────────
  // A thin panel that is nearly all glass, held off a round base by a rod.
  const display = group(root, [0, 0, -0.85]);
  const BODY = 1.8;
  mesh(display, disc(0.44, 0.022, 0.008, 64), silver, [0, 0, -0.12]);
  mesh(
    display,
    new THREE.CylinderGeometry(0.03, 0.03, 1.5, 24),
    silver,
    [0, 0.77, -0.2],
  );
  mesh(display, slab(0.2, 0.12, 0.16, 0.03), silver, [0, 1.5, -0.105]);
  mesh(display, slab(3.27, 2.07, 0.05, 0.075, { bevel: 0.006 }), silver, [
    0,
    BODY,
    0,
  ]);
  mesh(
    display,
    slab(3.256, 2.056, 0.005, 0.069, { bevel: 0.001 }),
    glassDark,
    [0, BODY, 0.0262],
    false,
  );
  const displayScreen = screen(display, 3.2, 2, [0, BODY, 0.0296]);
  const backMark = mesh(
    display,
    markGeometry(0.46),
    polished,
    [0, BODY, -0.0258],
    false,
  );
  backMark.rotation.y = Math.PI;
  anchor(display, 'screenTopLeft', [-1.6, BODY + 1, 0.03]);
  anchor(display, 'screenBottomRight', [1.6, BODY - 1, 0.03]);

  // ── Keyboard and trackpad ───────────────────────────────────────────────
  const TILT = 0.05;
  const keyboard = group(root, [0, 0.045, 0.82]);
  keyboard.rotation.x = TILT;
  mesh(
    keyboard,
    slab(KEY_COLUMNS * 0.145 + 0.1, 6 * 0.145 + 0.1, 0.04, 0.07, {
      flat: true,
    }),
    silver,
  );
  keys(keyboard, 0.145, 0.022, keyLight, '#77777c', [0, 0.028, 0]);

  const trackpad = group(root, [1.67, 0.041, 0.86]);
  trackpad.rotation.x = TILT;
  mesh(trackpad, slab(1, 0.8, 0.04, 0.07, { flat: true }), silver);
  mesh(
    trackpad,
    slab(0.985, 0.785, 0.004, 0.064, { flat: true, bevel: 0.001 }),
    glassLight,
    [0, 0.021, 0],
    false,
  );

  // ── Laptop ──────────────────────────────────────────────────────────────
  const laptop = group(root, [-2.7, 0, 0.6], 0.38);
  const DECK = 0.082;
  mesh(
    laptop,
    slab(2.25, 1.5, 0.07, 0.12, { flat: true, bevel: 0.009 }),
    silver,
    [0, 0.047, 0],
  );
  for (const x of [-0.95, 0.95]) {
    for (const z of [-0.6, 0.6]) {
      mesh(laptop, disc(0.05, 0.014, 0.004, 20), rubber, [x, 0, z], false);
    }
  }
  const PITCH = 0.118;
  mesh(
    laptop,
    slab(KEY_COLUMNS * PITCH + 0.05, 6 * PITCH + 0.05, 0.004, 0.035, {
      flat: true,
      bevel: 0.0015,
    }),
    black,
    [0, DECK + 0.0005, -0.21],
    false,
  );
  keys(laptop, PITCH, 0.012, keyDark, '#d2d2d7', [0, DECK + 0.007, -0.21]);
  mesh(
    laptop,
    slab(0.908, 0.508, 0.002, 0.034, { flat: true, bevel: 0 }),
    graphite,
    [0, DECK - 0.0006, 0.46],
    false,
  );
  mesh(
    laptop,
    slab(0.9, 0.5, 0.003, 0.03, { flat: true, bevel: 0.001 }),
    metal('#b9babd', 0.2),
    [0, DECK, 0.46],
    false,
  );
  // Ports: three on the left edge, one on the right.
  for (const [x, z] of [
    [-1, -0.47],
    [-1, -0.35],
    [-1, -0.23],
    [1, -0.47],
  ]) {
    box(
      laptop,
      [0.004, 0.02, 0.075],
      [x * 1.1255, 0.047, z],
      rubber,
      0.0018,
    ).castShadow = false;
  }
  // Speaker grilles either side of the keys.
  const dots = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.0052, 10).rotateX(-Math.PI / 2),
    rubber,
    8 * 39 * 2,
  );
  const dot = new THREE.Matrix4();
  let d = 0;
  for (const side of [-1, 1]) {
    for (let column = 0; column < 8; column++) {
      for (let row = 0; row < 39; row++) {
        dot.makeTranslation(
          side * (0.928 + column * 0.019),
          DECK + 0.0006,
          -0.571 + row * 0.019,
        );
        dots.setMatrixAt(d++, dot);
      }
    }
  }
  laptop.add(dots);
  parts += 2;
  const hinge = mesh(
    laptop,
    new THREE.CylinderGeometry(0.03, 0.03, 1.9, 24),
    black,
    [0, DECK + 0.004, -0.735],
  );
  hinge.rotation.z = Math.PI / 2;

  // The lid turns about its back edge. Its parts sit a little behind the
  // pivot so that, shut, the glass rests just above the keys.
  const lid = group(laptop, [0, DECK + 0.012, -0.74]);
  lid.rotation.x = LID_OPEN;
  mesh(
    lid,
    slab(2.25, 1.47, 0.032, 0.12, { bevel: 0.007 }),
    silver,
    [0, 0.74, -0.03],
  );
  mesh(
    lid,
    slab(2.22, 1.44, 0.004, 0.105, { bevel: 0.001 }),
    glassDark,
    [0, 0.74, -0.0125],
    false,
  );
  const laptopScreen = screen(lid, 2.13, 1.33, [0, 0.75, -0.0098]);
  const lidMark = mesh(
    lid,
    markGeometry(0.4),
    polished,
    [0, 0.74, -0.0465],
    false,
  );
  lidMark.rotation.y = Math.PI;

  // ── Studio box ──────────────────────────────────────────────────────────
  // The server: a low square of aluminium with rounded corners, two ports,
  // a card slot and a status light on the front, a vent across the back,
  // and the mark set into the top.
  const SIDE = 1.12;
  const TALL = 0.56;
  const LIFT = 0.028;
  const box3 = group(root, BOX, BOX_YAW);
  mesh(box3, disc(0.42, LIFT + 0.01, 0.006, 64), rubber, [0, 0, 0], false);
  mesh(
    box3,
    slab(SIDE, SIDE, TALL, 0.22, { flat: true, bevel: 0.014 }),
    silver,
    [0, LIFT + TALL / 2, 0],
  );
  const FRONT = SIDE / 2 + 0.0005;
  const PORTS = LIFT + 0.2;
  for (const x of [-0.26, -0.14]) {
    box(
      box3,
      [0.07, 0.028, 0.004],
      [x, PORTS, FRONT],
      rubber,
      0.0019,
    ).castShadow = false;
  }
  box(
    box3,
    [0.17, 0.012, 0.004],
    [0.06, PORTS, FRONT],
    rubber,
    0.0019,
  ).castShadow = false;
  const led = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const lamp = mesh(
    box3,
    new THREE.CircleGeometry(0.009, 20),
    led,
    [0.27, PORTS, FRONT + 0.002],
    false,
  );
  lamp.receiveShadow = false;

  const vents = ventTexture(0.62, 0.3);
  textures.push(vents);
  const vent = mesh(
    box3,
    new THREE.PlaneGeometry(0.62, 0.3),
    soften(
      new THREE.MeshStandardMaterial({
        color: silver.color,
        roughness: silver.roughness,
        metalness: 1,
        map: vents,
        transparent: true,
        depthWrite: false,
      }),
    ),
    [0, LIFT + TALL / 2 + 0.04, -SIDE / 2 - 0.0012],
    false,
  );
  vent.rotation.y = Math.PI;

  // The mark: dark and polished by day, lit from within for the last page.
  // Its glow is meant to be brighter than white, so its cap is far higher.
  const mark = soften(
    new THREE.MeshStandardMaterial({
      color: '#0c0c0e',
      metalness: 1,
      roughness: 0.14,
      emissive: '#000',
      side: THREE.DoubleSide,
    }),
    8,
  );
  const emblem = mesh(
    box3,
    markGeometry(0.5),
    mark,
    [0, LIFT + TALL + 0.0008, 0.02],
    false,
  );
  emblem.rotation.x = -Math.PI / 2;
  anchor(box3, 'emblem', [0, LIFT + TALL, 0]);

  // ── Phones ──────────────────────────────────────────────────────────────
  const phones: Phone[] = [];
  const spots: [x: number, z: number, yaw: number][] = [
    [-0.85, 2.02, 0.16],
    [0.15, 1.95, 0.05],
    [1.15, 1.95, -0.05],
    [2.15, 2.02, -0.16],
  ];
  const base = disc(0.25, 0.03, 0.008);
  const post = slab(0.06, 0.98, 0.02, 0.01);
  const puck = disc(0.16, 0.03, 0.006, 36).rotateX(Math.PI / 2);
  const bodyShape = slab(0.62, 1.355, 0.06, 0.13, { bevel: 0.012 });
  const glassShape = slab(0.6, 1.335, 0.004, 0.12, { bevel: 0.001 });
  for (const [x, z, yaw] of spots) {
    const stand = group(root, [x, 0, z], yaw);
    mesh(stand, base, silver);
    mesh(stand, post, silver, [0, 0.52, -0.095]).rotation.x = 0.05;
    const body = group(stand, [0, 0.98, 0.02]);
    body.rotation.x = -0.24;
    mesh(body, puck, silver, [0, 0.1, -0.06]);
    mesh(body, bodyShape, titanium);
    mesh(body, glassShape, glassDark, [0, 0, 0.031], false);
    phones.push({
      group: stand,
      screen: screen(body, 0.57, 1.304, [0, 0, 0.0338]),
    });
  }

  // ── Lines of light from the studio box to each phone ───────────────────
  // Every second a pulse leaves the box along each line, so the tick that
  // reaches all four phones at once has something to travel on.
  const links = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uStrength: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
        float head = fract(uTime) / 0.55;
        float pulse = exp(-pow((vUv.x - head) / 0.07, 2.0)) * step(head, 1.2);
        float ends = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x);
        float light = (0.3 + pulse * 1.6) * across * ends * uStrength;
        gl_FragColor = vec4(vec3(0.86, 0.92, 1.0) * light, 1.0);
      }
    `,
  });
  // The lines leave from under the front of the studio box as one trunk,
  // run forward past the last phone, and branch off to each stand.
  const TRUNK = 2.82;
  const wires = group(root, [0, 0, 0]);
  spots.forEach(([x, z], index) => {
    const lane = TRUNK + (index - 1.5) * 0.065;
    const bus = 2.56 + Math.abs(lane - x) * 0.085;
    const line = mesh(
      wires,
      ribbon(
        trace(
          [
            [lane, 0.5],
            [lane, bus],
            [x, bus],
            [x, z + 0.27],
          ],
          0.004,
          0.12,
        ),
        0.028,
        200,
      ),
      links,
      [0, 0, 0],
      false,
    );
    line.receiveShadow = false;
  });

  return {
    root,
    lid,
    display: displayScreen,
    laptop: laptopScreen,
    phones,
    sheen,
    links,
    wires,
    mark,
    led,
    anchors,
    parts,
    dispose() {
      textures.forEach((map) => map.dispose());
      root.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
    },
  };
}
