import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { disc, legendTexture, markGeometry, slab, soften } from './kit';

// Everything on the desk. The hardware is graphite, steel and black glass;
// the only colour in the room is what the projects show on their screens.

const { smoothstep: smooth, lerp, clamp } = THREE.MathUtils;
type P = THREE.Object3D;
type V = [number, number, number];
export const FONT = '"Archivo Wide"'; // `expanded` on a canvas does nothing in Safari

const metal = (color: string, roughness: number) =>
  soften(new THREE.MeshStandardMaterial({ color, roughness, metalness: 1 }));
const matte = (color: string, roughness: number, metalness = 0) =>
  soften(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
export const M = {
  graphite: metal('#6a6b71', 0.38),
  dark: metal('#3d3e43', 0.42),
  steel: metal('#b4b6bb', 0.3),
  polished: metal('#e6e7ea', 0.13),
  black: matte('#121214', 0.45, 0.3),
  rubber: matte('#09090a', 0.9),
  glass: matte('#030304', 0.07),
  key: matte('#17181a', 0.55),
  stone: matte('#8a8780', 1),
};
export const put = (
  p: P,
  g: THREE.BufferGeometry,
  m: THREE.Material,
  at: V = [0, 0, 0],
  shadow = true,
) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(...at);
  o.castShadow = shadow;
  o.receiveShadow = true;
  p.add(o);
  return o;
};
export const group = (p: P, at: V = [0, 0, 0], yaw = 0) => {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.y = yaw;
  p.add(g);
  return g;
};
/** A canvas drawn at its real pixel size. */
export const drawn = (
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) => {
  const e = document.createElement('canvas');
  e.width = w;
  e.height = h;
  const c = e.getContext('2d')!;
  draw(c);
  const t = new THREE.CanvasTexture(e);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return Object.assign(t, {
    redraw: (again: (c: CanvasRenderingContext2D) => void) => {
      c.clearRect(0, 0, w, h);
      again(c);
      t.needsUpdate = true;
    },
  });
};
const loader = new THREE.TextureLoader();
export const image = (src: string) => {
  const t = loader.load(src);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const lit = (map: THREE.Texture | null, clear = false) =>
  new THREE.MeshBasicMaterial({
    map,
    toneMapped: false,
    transparent: clear,
    depthWrite: !clear,
  });
/** A lit picture with rounded corners, facing +z. */
const screen = (
  p: P,
  w: number,
  h: number,
  map: THREE.Texture,
  at: V,
  r = 0.01,
) => {
  const s = new THREE.Shape();
  const x = w / 2,
    y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r);
  s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y);
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r);
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const face = new THREE.ShapeGeometry(s, 10),
    pos = face.attributes.position,
    uv = face.attributes.uv;
  for (let i = 0; i < pos.count; i++)
    uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  const o = put(p, face, lit(map), at, false);
  o.receiveShadow = false;
  return o.material as THREE.MeshBasicMaterial;
};
/** A small wooden fishing boat, pulled up on the sand and leaning over. The bow points to +x. */
const boat = (p: P) => {
  const b = group(p, [-0.03, 0.094, -0.03]);
  b.rotation.x = 0.24;
  b.scale.setScalar(1.16);
  const bow = (u: number, from: number, k: number) =>
    clamp((u - from) / (1 - from), 0, 1) ** k;
  const beam = (u: number) =>
    0.235 *
    (u < 0.42
      ? lerp(0.66, 1, smooth(u, -0.1, 0.42))
      : Math.max(0, 1 - bow(u, 0.42, 2.2)) ** 0.85);
  const keel = (u: number) => 0.012 + 0.17 * bow(u, 0.76, 2.4),
    rail = (u: number) =>
      0.235 + 0.17 * bow(u, 0.3, 2.1) + 0.035 * (1 - smooth(u, 0, 0.35));
  // A point of the hull: along it, up it, and how far out from the planking.
  const at = (u: number, v: number, side: number, out = 0) =>
    new THREE.Vector3(
      (u - 0.5) * 1.2 + 0.07 * u ** 8 * v,
      lerp(keel(u), rail(u), v ** 1.4),
      side * Math.max(0, beam(u) * v ** 0.52 + out * Math.min(1, (1 - u) * 14)),
    );
  const skin = (
    nu: number,
    nv: number,
    f: (u: number, v: number) => THREE.Vector3,
  ) => {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv),
      q = g.attributes.position,
      uv = g.attributes.uv;
    for (let i = 0; i < q.count; i++) {
      const o = f(uv.getX(i), uv.getY(i));
      q.setXYZ(i, o.x, o.y, o.z);
    }
    g.computeVertexNormals();
    return g;
  };
  const rod = (pts: THREE.Vector3[], r: number, n = 60) =>
    put(
      b,
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 10),
      M.stone,
    );
  const along = (n: number, f: (t: number) => THREE.Vector3) =>
    Array.from({ length: n + 1 }, (_, i) => f(i / n));
  M.stone.side = THREE.DoubleSide;
  for (const side of [-1, 1]) {
    // Six overlapping planks outside, ribs inside.
    put(
      b,
      skin(120, 72, (u, v) => at(u, v, side, 0.011 * (1 - ((v * 6) % 1)))),
      M.stone,
    );
    put(
      b,
      skin(80, 24, (u, v) => at(u, v, side, -0.014)),
      M.stone,
    );
    rod(
      along(60, (u) => at(u, 1, side, 0.002)),
      0.0125,
      120,
    );
    for (let u = 0.09; u < 0.9; u += 0.075)
      rod(
        along(10, (v) => at(u, 0.04 + v * 0.93, side, -0.016)),
        0.0065,
        20,
      );
  }
  put(
    b,
    skin(24, 24, (u, v) => {
      const o = at(0, v, 1);
      o.z *= u * 2 - 1;
      return o;
    }),
    M.stone,
  );
  rod([at(0, 1, -1), at(0, 1, 1)], 0.0125, 4);
  rod(
    along(16, (v) => at(1, v * 1.1, 1)),
    0.0145,
  );
  rod(
    along(40, (u) => at(u, 0, 1).setZ(0)),
    0.013,
    80,
  );
  for (const u of [0.17, 0.43, 0.68]) {
    const o = at(u, 0.7, 1, -0.012);
    put(b, new RoundedBoxGeometry(0.085, 0.014, o.z * 2, 2, 0.004), M.stone, [
      o.x,
      o.y,
      0,
    ]);
  }
  for (const [z, lift] of [
    [0.075, 0],
    [-0.055, 0.006],
  ]) {
    const from = new THREE.Vector3(-0.5, 0.232 + lift, z * 1.2),
      to = new THREE.Vector3(0.36, 0.236 + lift, z * 0.55);
    rod([from, to], 0.0095, 4);
    const blade = put(b, new THREE.SphereGeometry(1, 24, 16), M.stone, [
      from.x + 0.02,
      from.y,
      from.z,
    ]);
    blade.scale.set(0.12, 0.006, 0.03);
  }
  const name = drawn(1024, 200, (c) => {
    c.font = `600 150px ${FONT}`;
    c.textAlign = 'center';
    c.fillStyle = '#fff';
    c.fillText('La Línea', 512, 150);
  });
  put(
    b,
    skin(40, 8, (u, v) => at(0.62 + u * 0.24, 0.655 + v * 0.17, 1, 0.0135)),
    new THREE.MeshStandardMaterial({
      map: name,
      color: '#1b1a18',
      roughness: 1,
      transparent: true,
      depthWrite: false,
    }),
    [0, 0, 0],
    false,
  );
};
const phone = (p: P, map: THREE.Texture, at: V = [0, 0, 0]) => {
  const g = group(p, at);
  put(g, slab(0.78, 1.66, 0.075, 0.15, { bevel: 0.014 }), M.graphite);
  put(
    g,
    slab(0.755, 1.635, 0.004, 0.138, { bevel: 0.001 }),
    M.glass,
    [0, 0, 0.0385],
    false,
  );
  put(
    g,
    slab(0.75, 1.63, 0.004, 0.136, { bevel: 0.001 }),
    M.dark,
    [0, 0, -0.0385],
    false,
  );
  put(
    g,
    slab(0.36, 0.36, 0.03, 0.1, { bevel: 0.008 }),
    M.graphite,
    [0.17, 0.6, -0.05],
  );
  for (const [x, y] of [
    [0.09, 0.68],
    [0.25, 0.68],
    [0.17, 0.52],
  ])
    put(
      g,
      disc(0.062, 0.02, 0.006, 28).rotateX(-Math.PI / 2),
      M.glass,
      [x, y, -0.064],
      false,
    );
  put(
    g,
    new RoundedBoxGeometry(0.012, 0.2, 0.022, 2, 0.005),
    M.graphite,
    [0.392, 0.3, 0],
    false,
  );
  return { g, face: screen(g, 0.715, 1.595, map, [0, 0, 0.0412], 0.12) };
};

export interface Item {
  key: string;
  g: THREE.Group;
  r: number;
  h: number;
  /** `near` runs 0 to 1 as the page arrives; `light` is how lit its screens are; `age` is seconds since it arrived. */
  update: (near: number, light: number, t: number, age: number) => void;
}
export const items: Item[] = [];

export function build(scene: THREE.Scene) {
  const item = (
    key: string,
    x: number,
    z: number,
    yaw: number,
    r: number,
    h: number,
    make: (g: THREE.Group) => Item['update'],
  ) => {
    const g = group(scene, [x, 0, z], yaw);
    items.push({ key, g, r, h, update: make(g) });
  };
  /** 0 at rest and on arrival, 1 half way there. */
  const between = (n: number) => Math.sin(clamp(n, 0, 1) * Math.PI);

  item('db-games-grid', 0, -1.25, 0, 2.3, 3.5, (g) => {
    const W = 3.9,
      H = W / (1424 / 894),
      Y = 2.02;
    put(
      g,
      slab(1.5, 1.05, 0.035, 0.09, { flat: true, bevel: 0.008 }),
      M.graphite,
      [0, 0.0175, -0.1],
    );
    put(
      g,
      slab(0.62, 1.5, 0.05, 0.03, { bevel: 0.008 }),
      M.graphite,
      [0, 0.76, -0.38],
    ).rotation.x = -0.06;
    put(g, disc(0.24, 0.16, 0.012, 48).rotateX(Math.PI / 2), M.graphite, [
      0,
      Y - 0.35,
      -0.36,
    ]);
    put(
      g,
      slab(W + 0.13, H + 0.13, 0.055, 0.085, { bevel: 0.01 }),
      M.graphite,
      [0, Y, -0.032],
    );
    put(
      g,
      slab(W + 0.11, H + 0.11, 0.004, 0.078, { bevel: 0.001 }),
      M.glass,
      [0, Y, -0.002],
      false,
    );
    const face = screen(
      g,
      W,
      H,
      image('/img/games-grid-mockup.webp'),
      [0, Y, 0.004],
      0.02,
    );
    return (_n, light) => face.color.setScalar(light);
  });

  item('keys', 0, 1.0, 0, 1.4, 0.2, (g) => {
    const rowsOf = [
      [1.5, ...Array(13).fill(1)],
      [...Array(13).fill(1), 1.5],
      [1.5, ...Array(13).fill(1)],
      [1.75, ...Array(11).fill(1), 1.75],
      [2.25, ...Array(10).fill(1), 2.25],
      [1, 1, 1, 1.25, 5, 1.25, 1],
    ] as number[][];
    const keys = [
      ...rowsOf.flatMap((row, r) => {
        let x = 0;
        return row.map((w) => {
          x += w;
          return [x - w / 2, r + 0.5, w, 1];
        });
      }),
      [12, 5.75, 1, 0.5],
      [13, 5.25, 1, 0.5],
      [13, 5.75, 1, 0.5],
      [14, 5.75, 1, 0.5],
    ];
    const U = 0.18,
      cap = U * 0.86;
    g = group(g, [0, 0.055, 0]);
    g.rotation.x = 0.05;
    put(
      g,
      slab(14.5 * U + 0.13, 6 * U + 0.13, 0.06, 0.08, {
        flat: true,
        bevel: 0.01,
      }),
      M.graphite,
    );
    const caps = new THREE.InstancedMesh(
        new RoundedBoxGeometry(cap, 0.04, cap, 2, 0.014),
        M.key,
        keys.length,
      ),
      m4 = new THREE.Matrix4();
    keys.forEach(([x, z, w, d], i) => {
      m4.makeScale((w * U - U + cap) / cap, 1, (d * U - U + cap) / cap);
      m4.setPosition((x - 7.25) * U, 0.046, (z - 3) * U);
      caps.setMatrixAt(i, m4);
    });
    caps.castShadow = caps.receiveShadow = true;
    g.add(caps);
    const print = put(
      g,
      new THREE.PlaneGeometry(14.5 * U, 6 * U),
      new THREE.MeshBasicMaterial({
        map: legendTexture(keys, 14.5, 6, '#f3f1ed'),
        transparent: true,
        depthWrite: false,
      }),
      [0, 0.068, 0],
      false,
    );
    print.rotation.x = -Math.PI / 2;
    return (_n, light) =>
      (print.material as THREE.MeshBasicMaterial).color.setScalar(
        0.1 + light * 0.5,
      );
  });

  item('writ-in-water', -3.0, 1.45, 0.3, 1.6, 1.6, (g) => {
    // A handheld. It leaves its dock and turns to face you.
    put(
      g,
      slab(1.1, 0.5, 0.12, 0.06, { flat: true, bevel: 0.012 }),
      M.black,
      [0, 0.06, -0.05],
    );
    const b = group(g, [0, 0.8, 0]);
    put(b, slab(3.05, 1.34, 0.2, 0.46, { bevel: 0.055 }), M.dark);
    put(
      b,
      slab(1.86, 1.14, 0.012, 0.07, { bevel: 0.003 }),
      M.glass,
      [0, 0, 0.1],
      false,
    );
    const face = screen(
      b,
      1.76,
      0.99,
      image('/img/writ-in-water.webp'),
      [0, 0, 0.1068],
      0.03,
    );
    const cup = new THREE.LatheGeometry(
      [
        [0, 0.05],
        [0.07, 0.052],
        [0.115, 0.075],
        [0.135, 0.07],
        [0.142, 0.05],
        [0.13, 0.025],
        [0.06, 0.01],
        [0.05, -0.05],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      40,
    ).rotateX(Math.PI / 2);
    const sticks = [
      [-1.24, 0.27],
      [1.24, -0.22],
    ].map(([x, y]) => {
      put(
        b,
        new THREE.TorusGeometry(0.17, 0.014, 12, 48),
        M.graphite,
        [x, y, 0.1],
        false,
      );
      put(
        b,
        new THREE.CircleGeometry(0.165, 40),
        M.rubber,
        [x, y, 0.1015],
        false,
      );
      const s = group(b, [x, y, 0.13]);
      put(s, cup, M.rubber);
      return s;
    });
    for (const [w, h] of [
      [0.36, 0.115],
      [0.115, 0.36],
    ])
      put(
        b,
        slab(w, h, 0.05, 0.024, { bevel: 0.01 }),
        M.black,
        [-1.24, -0.24, 0.118],
      );
    for (const [x, y] of [
      [0, 0.13],
      [0, -0.13],
      [0.13, 0],
      [-0.13, 0],
    ])
      put(b, disc(0.062, 0.05, 0.014, 32).rotateX(Math.PI / 2), M.black, [
        1.24 + x,
        0.29 + y,
        0.095,
      ]);
    for (const s of [-1, 1]) {
      put(b, slab(0.72, 0.13, 0.13, 0.055, { bevel: 0.02 }), M.black, [
        s * 0.98,
        0.665,
        -0.03,
      ]);
      put(
        b,
        disc(0.026, 0.02, 0.006, 20).rotateX(Math.PI / 2),
        M.graphite,
        [s * 1.04, 0.5, 0.095],
        false,
      );
    }
    const holes = new THREE.InstancedMesh(
        new THREE.CircleGeometry(0.011, 10),
        M.rubber,
        24,
      ),
      m4 = new THREE.Matrix4();
    for (let i = 0; i < 24; i++) {
      m4.makeTranslation(
        (i < 12 ? -1 : 1) * (1.0 + (i % 4) * 0.045) + (i < 12 ? 0 : 0),
        -0.5 - Math.floor((i % 12) / 4) * 0.045,
        0.1012,
      );
      holes.setMatrixAt(i, m4);
    }
    b.add(holes);
    return (near, light, t) => {
      const up = smooth(near, 0.3, 1);
      b.position.y = lerp(0.8, 1.06, up) + Math.sin(t * 1.1) * 0.018 * up;
      b.rotation.set(
        lerp(-0.34, -0.1, up),
        between(near) * 0.9 - up * 0.06,
        Math.sin(t * 0.8) * 0.012 * up,
      );
      sticks.forEach((s, i) =>
        s.rotation.set(
          Math.sin(t * 1.3 + i * 2) * 0.16 * up,
          Math.cos(t * 1.7 + i) * 0.16 * up,
          0,
        ),
      );
      face.color.setScalar(light * 1.25);
    };
  });

  item('el-impostor', 3.75, -0.7, -0.12, 2, 1.95, (g) => {
    // Four phones from a real round. One of them is lying.
    const all = [0, 1, 2, 3].map((i) => {
      const x = (i - 1.5) * 0.98,
        s = group(g, [x, 0, Math.abs(i - 1.5) * 0.13], -(i - 1.5) * 0.1);
      put(s, disc(0.3, 0.035, 0.01, 56), M.graphite);
      put(
        s,
        new THREE.CylinderGeometry(0.022, 0.022, 0.3, 20),
        M.graphite,
        [0, 0.17, 0],
      );
      const map = image(`/img/impostor/player-${i}.webp`);
      map.repeat.set(0.25, 1);
      const turn = group(s, [0, 1.13, 0]);
      const ph = phone(turn, map);
      ph.g.rotation.x = -0.05;
      return { turn, map, face: ph.face };
    });
    return (near, light, t) => {
      const step = Math.floor(t / 2.8) % 4;
      all.forEach(({ turn, map, face }, i) => {
        turn.rotation.y =
          (1 - smooth(near, 0.12 + i * 0.12, 0.6 + i * 0.12)) * Math.PI * 2;
        map.offset.x = step / 4;
        face.color.setScalar(light);
      });
    };
  });

  item('nosotros', 5.15, 1.5, -0.22, 1.5, 1.95, (g) => {
    // Two phones, one picture. Behind them, the server it runs on.
    const box = group(g, [0.15, 0, -1.0], 0.2);
    put(
      box,
      slab(1.5, 1.5, 0.62, 0.3, { flat: true, bevel: 0.02 }),
      M.graphite,
      [0, 0.35, 0],
    );
    put(box, disc(0.56, 0.05, 0.006, 64), M.rubber, [0, 0, 0], false);
    const mark = put(
      box,
      markGeometry(0.62),
      lit(null),
      [0, 0.6615, 0.02],
      false,
    );
    mark.rotation.x = -Math.PI / 2;
    const both = drawn(1024, 1142, (c) => {
      const bg = c.createRadialGradient(512, 600, 60, 512, 600, 760);
      bg.addColorStop(0, '#5a4650');
      bg.addColorStop(1, '#17121a');
      c.fillStyle = bg;
      c.fillRect(0, 0, 1024, 1142);
    });
    new THREE.ImageLoader().load('/img/nosotros.png', (img) =>
      both.redraw((c) => {
        const bg = c.createRadialGradient(512, 600, 60, 512, 600, 760);
        bg.addColorStop(0, '#6a5260');
        bg.addColorStop(1, '#19141c');
        c.fillStyle = bg;
        c.fillRect(0, 0, 1024, 1142);
        c.drawImage(img, 32, 190, 960, 960);
      }),
    );
    const pair = [-1, 1].map((s) => {
      const map = both.clone();
      map.repeat.set(0.5, 1);
      map.offset.x = s < 0 ? 0 : 0.5;
      const p = group(g, [s * 0.4, 0, 0.15]);
      put(
        p,
        slab(0.5, 0.42, 0.05, 0.05, { flat: true, bevel: 0.01 }),
        M.graphite,
        [0, 0.025, 0],
      );
      const ph = phone(p, map, [0, 0.86, 0]);
      ph.g.rotation.x = -0.09;
      return { p, s, face: ph.face, map };
    });
    let ready = false;
    return (near, light) => {
      if (!ready && both.version > 1) {
        ready = true;
        pair.forEach((q) => (q.map.needsUpdate = true));
      }
      const apart = between(near);
      pair.forEach(({ p, s, face }) => {
        p.position.x = s * (0.397 + apart * 0.75);
        p.position.z = 0.15 + apart * 0.25;
        p.rotation.y = -s * apart * 0.7;
        face.color.setScalar(light);
      });
      (mark.material as THREE.MeshBasicMaterial).color.setScalar(
        0.06 + light * 0.6,
      );
    };
  });

  item('morrow-lab', -4.6, -0.9, 0.38, 1.75, 2.1, (g) => {
    // The lid comes down and opens again on your ticket.
    const W = 2.9,
      D = 1.95;
    put(
      g,
      slab(W, D, 0.085, 0.14, { flat: true, bevel: 0.012 }),
      M.graphite,
      [0, 0.055, 0],
    );
    put(
      g,
      slab(W * 0.8, 0.98, 0.004, 0.05, { flat: true, bevel: 0.001 }),
      M.black,
      [0, 0.099, -0.28],
      false,
    );
    const caps = new THREE.InstancedMesh(
        new RoundedBoxGeometry(0.135, 0.02, 0.135, 2, 0.007),
        M.key,
        14 * 6,
      ),
      m4 = new THREE.Matrix4();
    for (let i = 0; i < 84; i++) {
      m4.makeTranslation(
        ((i % 14) - 6.5) * 0.16,
        0.109,
        -0.28 + (Math.floor(i / 14) - 2.5) * 0.157,
      );
      caps.setMatrixAt(i, m4);
    }
    g.add(caps);
    put(
      g,
      slab(1.15, 0.62, 0.004, 0.035, { flat: true, bevel: 0.0015 }),
      M.steel,
      [0, 0.0985, 0.59],
      false,
    );
    const lid = group(g, [0, 0.112, -D / 2 + 0.03]);
    put(lid, slab(W, D * 0.97, 0.042, 0.14, { bevel: 0.009 }), M.graphite, [
      0,
      D * 0.485,
      -0.034,
    ]);
    put(
      lid,
      slab(W - 0.03, D * 0.97 - 0.03, 0.004, 0.128, { bevel: 0.001 }),
      M.glass,
      [0, D * 0.485, -0.0115],
      false,
    );
    const back = put(
      lid,
      markGeometry(0.5),
      M.polished,
      [0, D * 0.485, -0.0556],
      false,
    );
    back.rotation.y = Math.PI;
    const face = screen(
      lid,
      2.76,
      1.725,
      image('/img/morrow-lab.webp'),
      [0, D * 0.485 + 0.02, -0.0088],
      0.05,
    );
    return (near, light) => {
      const shut = smooth(between(near), 0, 1);
      lid.rotation.x = -0.3 + shut * 1.45;
      face.color.setScalar(light * (1 - shut * 0.7) * 0.9);
    };
  });

  item('lineup', -7.75, 0.2, 0.34, 1.05, 1.9, (g) => {
    // A focus timer: sixty lights, one a second.
    const R = 0.82,
      Y = 0.98;
    put(
      g,
      slab(0.9, 0.5, 0.06, 0.1, { flat: true, bevel: 0.012 }),
      M.graphite,
      [0, 0.03, 0],
    );
    put(
      g,
      slab(0.3, 0.3, 0.1, 0.03, { bevel: 0.01 }),
      M.graphite,
      [0, 0.17, -0.03],
    );
    const d = group(g, [0, Y, 0]);
    d.rotation.x = -0.06;
    put(
      d,
      new THREE.LatheGeometry(
        [
          [0, -0.13],
          [R - 0.1, -0.13],
          [R - 0.02, -0.1],
          [R, -0.05],
          [R, 0.05],
          [R - 0.012, 0.07],
          [R - 0.04, 0.078],
          [R - 0.055, 0.06],
          [0, 0.06],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        96,
      ).rotateX(Math.PI / 2),
      M.graphite,
    );
    put(
      d,
      new THREE.CircleGeometry(R - 0.056, 80),
      M.glass,
      [0, 0, 0.0615],
      false,
    );
    const ticks = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(0.017, 0.095),
        lit(null),
        60,
      ),
      m4 = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      z = new THREE.Vector3(0, 0, 1),
      one = new THREE.Vector3(1, 1, 1),
      at = new THREE.Vector3(),
      tone = new THREE.Color();
    for (let i = 0; i < 60; i++) {
      const a = (-i / 60) * Math.PI * 2;
      m4.compose(
        at.set(-Math.sin(a) * 0.645, Math.cos(a) * 0.645, 0.064),
        q.setFromAxisAngle(z, a),
        one,
      );
      ticks.setMatrixAt(i, m4);
      ticks.setColorAt(i, tone.set('#fff'));
    }
    d.add(ticks);
    const paint = (left: number) => (c: CanvasRenderingContext2D) => {
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.font = `600 128px ${FONT}`;
      c.fillText(
        `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`,
        256,
        170,
      );
      c.font = `600 34px ${FONT}`;
      c.globalAlpha = 0.62;
      c.fillText('LINE.UP', 256, 236);
    };
    const dial = drawn(512, 300, paint(1500));
    const label = put(
      d,
      new THREE.PlaneGeometry(1.0, 0.586),
      lit(dial, true),
      [0, -0.04, 0.065],
      false,
    );
    let shown = 1500;
    return (near, light, _t, age) => {
      const left = 1500 - Math.floor(near > 0.5 ? age : 0),
        on =
          near > 0.02 && near < 0.98
            ? near * 60
            : 60 - (near >= 0.98 ? age % 60 : 0);
      if (left !== shown) {
        shown = left;
        dial.redraw(paint(left));
      }
      for (let i = 0; i < 60; i++)
        ticks.setColorAt(
          i,
          tone.setScalar(light * lerp(0.13, 1, clamp(on - i, 0, 1))),
        );
      ticks.instanceColor!.needsUpdate = true;
      (label.material as THREE.MeshBasicMaterial).color.setScalar(light);
    };
  });

  item('icloud-passwords-plus', -6.15, 1.6, 0.28, 1.0, 1.75, (g) => {
    // Six digits in, and it opens.
    const l = group(g, [0, 0, 0]);
    put(
      l,
      slab(1.35, 1.06, 0.5, 0.15, { bevel: 0.035 }),
      M.graphite,
      [0, 0.53, 0],
    );
    put(
      l,
      slab(1.0, 0.27, 0.012, 0.09, { bevel: 0.004 }),
      M.glass,
      [0, 0.56, 0.25],
      false,
    );
    const dots = [0, 1, 2, 3, 4, 5].map(
      (i) =>
        put(
          l,
          new THREE.CircleGeometry(0.036, 28),
          lit(null),
          [-0.35 + i * 0.14, 0.56, 0.258],
          false,
        ).material as THREE.MeshBasicMaterial,
    );
    for (const s of [-1, 1])
      put(l, disc(0.135, 0.03, 0.01, 48), M.steel, [s * 0.4, 1.05, 0]);
    const arc = new THREE.CurvePath<THREE.Vector3>();
    const v = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    arc.add(new THREE.LineCurve3(v(-0.4, -0.5), v(-0.4, 0.22)));
    arc.add(
      new THREE.CubicBezierCurve3(
        v(-0.4, 0.22),
        v(-0.4, 0.755),
        v(0.4, 0.755),
        v(0.4, 0.22),
      ),
    );
    arc.add(new THREE.LineCurve3(v(0.4, 0.22), v(0.4, -0.12)));
    const bow = group(l, [0, 1.05, 0]);
    put(bow, new THREE.TubeGeometry(arc, 120, 0.095, 28), M.polished);
    put(
      bow,
      new THREE.SphereGeometry(0.095, 28, 14),
      M.polished,
      [0.4, -0.12, 0],
      false,
    );
    return (near, light, _t, age) => {
      const s = near > 0.9 ? age % 7 : 0,
        open = smooth(s, 1.75, 1.95) * (1 - smooth(s, 5.6, 6.1));
      dots.forEach((d, i) =>
        d.color.setScalar(light * (s > 0.45 + i * 0.19 && s < 6 ? 1 : 0.14)),
      );
      bow.position.y = 1.05 + open * 0.24;
      bow.rotation.y = smooth(s, 2.1, 2.7) * (1 - smooth(s, 4.8, 5.4)) * -0.55;
    };
  });

  item('about', 7.25, 0.35, -0.2, 1.6, 2.2, (g) => {
    // The photo, and a fishing boat from La Atunara, cut from stone.
    const f = group(g, [-0.45, 1.06, 0]);
    put(f, slab(1.72, 2.08, 0.07, 0.03, { bevel: 0.01 }), M.black);
    put(
      f,
      slab(1.62, 1.98, 0.004, 0.012, { bevel: 0.001 }),
      M.glass,
      [0, 0, 0.035],
      false,
    );
    const face = screen(
      f,
      1.56,
      1.56 * (1200 / 979),
      image('/img/pfp.jpg'),
      [0, 0, 0.0385],
      0.008,
    );
    put(
      g,
      slab(0.8, 0.5, 0.04, 0.05, { flat: true, bevel: 0.01 }),
      M.graphite,
      [-0.45, 0.02, -0.05],
    );
    const s = group(g, [1.0, 0, 0.4], -0.12);
    put(
      s,
      slab(1.5, 0.62, 0.09, 0.03, { flat: true, bevel: 0.01 }),
      M.black,
      [0, 0.045, 0],
    );
    boat(s);
    return (near, light) => {
      f.rotation.set(-0.08, 0.08 + between(near) * 0.6, 0);
      face.color.setScalar(light * 0.74);
    };
  });
}

/** Cuts every object off at the desk top, so it can sink out of sight. */
export const sinkable = () => {
  const top = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
  items.forEach((it) =>
    it.g.traverse((o) => {
      if (o instanceof THREE.Mesh)
        (o.material as THREE.Material).clippingPlanes = top;
    }),
  );
};

/** Lettering lit from behind: the shape, and the light it leaves on the wall. */
export const sign = (
  scene: THREE.Scene,
  w: number,
  h: number,
  ratio: number,
  draw: (c: CanvasRenderingContext2D, W: number, H: number) => void,
) => {
  const H = Math.round(2048 / ratio);
  const map = drawn(2048, H, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, 2048, H);
    c.fillStyle = '#fff';
    c.globalCompositeOperation = 'lighter';
    for (const [blur, a] of [
      [150, 0.3],
      [60, 0.26],
      [18, 0.22],
    ]) {
      c.save();
      c.shadowColor = `rgba(255,244,230,${a})`;
      c.shadowBlur = blur;
      c.shadowOffsetX = 5000;
      c.translate(-5000, 0);
      draw(c, 2048, H);
      c.restore();
    }
    draw(c, 2048, H);
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      map,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  scene.add(m);
  return m;
};
