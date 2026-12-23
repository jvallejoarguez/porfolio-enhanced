// The art for the invented games: each one is a small lit scene, rendered once.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const TAU = Math.PI * 2;
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const rand = (n) => Math.abs(Math.sin(n * 127.1 + 3.7) * 43758.5453) % 1;
const hash = (x, y, z) => rand(x * 1.13 + y * 57.7 + z * 113.3);
const noise = (x, y, z) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    f = (t) => t * t * (3 - 2 * t),
    u = f(x - i),
    v = f(y - j),
    w = f(z - k);
  const at = (a, b, c) => hash(i + a, j + b, k + c);
  return lerp(
    lerp(
      lerp(at(0, 0, 0), at(1, 0, 0), u),
      lerp(at(0, 1, 0), at(1, 1, 0), u),
      v,
    ),
    lerp(
      lerp(at(0, 0, 1), at(1, 0, 1), u),
      lerp(at(0, 1, 1), at(1, 1, 1), u),
      v,
    ),
    w,
  );
};
const fbm = (x, y, z, o = 4) => {
  let s = 0,
    a = 0.5;
  for (let i = 0; i < o; i++) {
    s += a * noise(x, y, z);
    x *= 2.03;
    y *= 2.03;
    z *= 2.03;
    a *= 0.5;
  }
  return s;
};

// ── Kit ────────────────────────────────────────────────────────────────
const mat = (color, o = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, ...o });
const gold = mat('#ffbe4d', { metalness: 1, roughness: 0.27 });
const steel = mat('#aebbd0', { metalness: 1, roughness: 0.3 });
const dark = mat('#0c0d12', { roughness: 0.35, clearcoat: 1 });
const glow = (color, k = 1) =>
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(k),
  });
const put = (p, g, m, at = [0, 0, 0], turn = [0, 0, 0]) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(...at);
  o.rotation.set(...turn);
  o.castShadow = o.receiveShadow = true;
  p.add(o);
  return o;
};
const group = (p, at = [0, 0, 0], turn = [0, 0, 0], s = 1) => {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.set(...turn);
  g.scale.setScalar(s);
  p.add(g);
  return g;
};
const lathe = (points, n = 96) =>
  new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    n,
  );
const paint = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
/** A tube that narrows along its length. */
const taper = (points, r0, r1, curve = 0.8, seg = 90, rad = 24) => {
  const path = new THREE.CatmullRomCurve3(points),
    g = new THREE.TubeGeometry(path, seg, 1, rad),
    p = g.attributes.position,
    v = V(0, 0);
  for (let i = 0; i <= seg; i++) {
    const c = path.getPointAt(i / seg),
      r = lerp(r0, r1, (i / seg) ** curve) * (i === seg ? 0.01 : 1);
    for (let j = 0; j <= rad; j++) {
      const n = i * (rad + 1) + j;
      v.fromBufferAttribute(p, n).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(n, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
};
const swell = (g, f) => {
  const p = g.attributes.position,
    v = V(0, 0);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    f(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
};
const soft = paint(256, 256, (c) => {
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.25, 'rgba(255,255,255,.55)');
  g.addColorStop(0.55, 'rgba(255,255,255,.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
});
const disc = paint(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,.5)');
  g.addColorStop(0.82, 'rgba(255,255,255,.62)');
  g.addColorStop(0.92, 'rgba(255,255,255,.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
const puff = paint(256, 256, (c, w) => {
  const d = c.createImageData(w, w);
  for (let y = 0; y < w; y++)
    for (let x = 0; x < w; x++) {
      const r = Math.hypot(x - 128, y - 128) / 128,
        a = clamp((fbm(x / 34, y / 34, 7) * 1.7 - 0.35) * (1 - r) * 1.8, 0, 1);
      d.data.set([255, 255, 255, a * 255], (y * w + x) * 4);
    }
  c.putImageData(d, 0, 0);
});
const flare = (
  p,
  at,
  size,
  color,
  k = 1,
  map = soft,
  blending = THREE.AdditiveBlending,
) => {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      color: new THREE.Color(color).multiplyScalar(k * 0.45),
      blending,
      transparent: true,
      depthWrite: false,
      opacity: blending === THREE.AdditiveBlending ? 1 : k,
    }),
  );
  if (blending !== THREE.AdditiveBlending) s.material.color.set(color);
  s.position.set(...at);
  s.scale.setScalar(size);
  p.add(s);
  return s;
};
const dust = (
  p,
  n,
  color,
  {
    box = [5, 5, 4],
    at = [0, 0, 0],
    size = [0.03, 0.14],
    k = 0.8,
    map = disc,
    seed = 1,
  } = {},
) => {
  for (let i = 0; i < n; i++) {
    const r = (j) => rand(i * 5.3 + j + seed * 31);
    flare(
      p,
      [
        at[0] + (r(1) - 0.5) * box[0],
        at[1] + (r(2) - 0.5) * box[1],
        at[2] + (r(3) - 0.5) * box[2],
      ],
      lerp(size[0], size[1], r(4) ** 3),
      color,
      k * (0.3 + r(5) * 0.7),
      map,
    );
  }
};
const coinFace = paint(256, 256, (c) => {
  c.fillStyle = '#808080';
  c.fillRect(0, 0, 256, 256);
  c.strokeStyle = '#fff';
  c.lineWidth = 12;
  c.beginPath();
  c.arc(128, 128, 100, 0, TAU);
  c.stroke();
  c.fillStyle = '#fff';
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10 - Math.PI / 2,
      r = i % 2 ? 27 : 64;
    c.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
  }
  c.fill();
});
const coinMat = mat('#ffb938', {
  metalness: 1,
  roughness: 0.4,
  bumpMap: coinFace,
  bumpScale: 6,
});
const coin = (p, at, turn, s = 1) => {
  const o = put(
    p,
    new THREE.CylinderGeometry(0.2, 0.2, 0.045, 48),
    [gold, coinMat, coinMat],
    at,
    turn,
  );
  o.scale.setScalar(s);
  return o;
};
const pile = (
  p,
  n,
  { w = 3.6, d = 1.8, h = 0.5, at = [0, 0, 0], seed = 1 } = {},
) => {
  for (let i = 0; i < n; i++) {
    const r = (j) => rand(i * 7.7 + j + seed * 17),
      x = (r(1) - 0.5) * w,
      z = (r(2) - 0.5) * d,
      top = h * (1 - (x / (w * 0.5)) ** 2) * (1 - (z / (d * 0.6)) ** 2);
    coin(
      p,
      [at[0] + x, at[1] + Math.max(0, top) * r(3) ** 0.4, at[2] + z],
      [(r(4) - 0.5) * 1.5, r(5) * TAU, (r(6) - 0.5) * 1.5],
    );
  }
};

// ── The games ──────────────────────────────────────────────────────────
const RED = [32, 19, 21, 25, 34, 27, 36, 30, 23, 5, 16, 1, 14, 9, 18, 7, 12, 3];
const ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24,
  16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];
function roulette(root) {
  const g = group(root, [0, 0, 0], [0.98, 0, -0.1]);
  const wood = mat('#5b1d0b', {
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  put(
    g,
    lathe(
      [
        [0, -0.36],
        [1.5, -0.36],
        [1.68, -0.16],
        [1.7, 0.14],
        [1.64, 0.22],
        [1.54, 0.22],
        [1.44, 0.14],
        [1.2, 0.0],
        [1.17, -0.05],
      ],
      160,
    ),
    wood,
  );
  put(
    g,
    new THREE.TorusGeometry(1.59, 0.035, 20, 160),
    gold,
    [0, 0.225, 0],
    [Math.PI / 2, 0, 0],
  );
  put(
    g,
    new THREE.TorusGeometry(1.18, 0.022, 16, 160),
    gold,
    [0, 0.0, 0],
    [Math.PI / 2, 0, 0],
  );
  const face = paint(2048, 2048, (c) => {
    c.translate(1024, 1024);
    ORDER.forEach((n, i) => {
      const a = (i / 37) * TAU,
        s = TAU / 37;
      c.fillStyle =
        n === 0 ? '#0b9a4e' : RED.includes(n) ? '#d0101f' : '#0a0a0d';
      c.beginPath();
      c.arc(0, 0, 1010, a - s / 2, a + s / 2);
      c.arc(0, 0, 560, a + s / 2, a - s / 2, true);
      c.fill();
      c.save();
      c.rotate(a + Math.PI / 2);
      c.fillStyle = '#fff';
      c.font = '700 96px Archivo';
      c.textAlign = 'center';
      c.fillText(n, 0, -868);
      c.restore();
    });
    c.strokeStyle = '#f0c46c';
    for (const r of [1008, 838, 566]) {
      c.lineWidth = 9;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    }
  });
  put(
    g,
    new THREE.CircleGeometry(1.17, 160),
    mat('#fff', {
      map: face,
      roughness: 0.6,
      clearcoat: 0.35,
      envMapIntensity: 0.5,
    }),
    [0, -0.05, 0],
    [-Math.PI / 2, 0, 0],
  );
  for (let i = 0; i < 37; i++) {
    const a = ((i + 0.5) / 37) * TAU,
      h = group(g, [0, 0, 0], [0, -a, 0]);
    put(h, new THREE.BoxGeometry(0.3, 0.05, 0.011), gold, [0.81, -0.03, 0]);
  }
  put(
    g,
    lathe(
      [
        [0.65, -0.05],
        [0.6, 0.02],
        [0.36, 0.1],
        [0.17, 0.15],
        [0.12, 0.26],
        [0.1, 0.42],
        [0.17, 0.48],
        [0.17, 0.53],
        [0.09, 0.58],
        [0.07, 0.66],
        [0.1, 0.72],
        [0, 0.79],
      ],
      96,
    ),
    gold,
  );
  for (let i = 0; i < 4; i++) {
    const h = group(g, [0, 0.36, 0], [0, (i * Math.PI) / 2 + 0.5, 0]);
    put(
      h,
      new THREE.CylinderGeometry(0.028, 0.036, 0.42, 20),
      gold,
      [0.27, 0, 0],
      [0, 0, Math.PI / 2],
    );
    put(h, new THREE.SphereGeometry(0.066, 32, 24), gold, [0.5, 0, 0]);
  }
  for (let i = 0; i < 8; i++) {
    const h = group(g, [0, 0, 0], [0, (i * TAU) / 8 + 0.2, 0]),
      d = put(h, new THREE.OctahedronGeometry(0.07), gold, [1.34, 0.1, 0]);
    d.scale.set(i % 2 ? 1.6 : 0.7, 0.5, i % 2 ? 0.7 : 1.6);
  }
  put(
    g,
    new THREE.SphereGeometry(0.075, 40, 30),
    mat('#fff', {
      roughness: 0.08,
      clearcoat: 1,
      emissive: '#fff',
      emissiveIntensity: 0.35,
    }),
    [0.32, 0.06, 0.78],
  );
  for (let i = 1; i < 16; i++) {
    const a = 1.18 + i * 0.045;
    flare(
      g,
      [Math.cos(a) * 0.84, 0.06, Math.sin(a) * 0.84],
      0.24,
      '#fff3d0',
      0.3 * (1 - i / 16),
    );
  }
}

const cardFace = (rank, suit, color) =>
  paint(700, 980, (c, w, h) => {
    c.beginPath();
    c.roundRect(4, 4, w - 8, h - 8, 54);
    c.clip();
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, '#e9e4d8');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d9a441';
    c.lineWidth = 7;
    c.beginPath();
    c.roundRect(30, 30, w - 60, h - 60, 36);
    c.stroke();
    c.fillStyle = color;
    c.textAlign = 'center';
    for (const flip of [0, 1]) {
      c.save();
      if (flip) {
        c.translate(w, h);
        c.rotate(Math.PI);
      }
      c.font = '800 170px Archivo';
      c.fillText(rank, 118, 200);
      c.font = '130px serif';
      c.fillText(suit, 118, 318);
      c.restore();
    }
    c.font = '430px serif';
    c.textBaseline = 'middle';
    c.fillText(suit, w / 2, h / 2 + 20);
  });
const chipFace = (color) =>
  paint(512, 512, (c) => {
    c.translate(256, 256);
    c.fillStyle = color;
    c.beginPath();
    c.arc(0, 0, 256, 0, TAU);
    c.fill();
    c.fillStyle = '#fff';
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate((i * TAU) / 8);
      c.fillRect(-32, -256, 64, 74);
      c.restore();
    }
    c.strokeStyle = '#f3cd7c';
    c.lineWidth = 9;
    for (const r of [174, 138]) {
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    }
    c.fillStyle = '#f3cd7c';
    c.font = '800 150px Archivo';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('7', 0, 10);
  });
const chipEdge = (color) =>
  paint(1024, 64, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 1024, 64);
    c.fillStyle = '#fff';
    for (let i = 0; i < 8; i++) c.fillRect(i * 128 + 48, 0, 32, 64);
    c.fillStyle = 'rgba(0,0,0,.35)';
    c.fillRect(0, 0, 1024, 5);
    c.fillRect(0, 59, 1024, 5);
  });
const chips = {};
const chip = (p, color, at, turn = [0, 0, 0], s = 1) => {
  chips[color] ??= [
    mat('#fff', { map: chipEdge(color), roughness: 0.35, clearcoat: 1 }),
    mat('#fff', { map: chipFace(color), roughness: 0.3, clearcoat: 1 }),
  ];
  const [e, f] = chips[color],
    o = put(
      p,
      new THREE.CylinderGeometry(0.36, 0.36, 0.085, 64),
      [e, f, f],
      at,
      turn,
    );
  o.scale.setScalar(s);
  return o;
};
function blackjack(root) {
  [
    ['7', '♠', '#0d0f16', 0.36, -0.86, -0.12],
    ['7', '♦', '#c80f22', -0.36, 0.86, 0],
    ['7', '♥', '#c80f22', 0.0, 0, 0.16],
  ].forEach(([r, s, c, turn, x, z]) => {
    const h = group(root, [x * 0.55, -1.15, z], [-0.12, x * -0.2, turn]),
      map = cardFace(r, s, c);
    const bend = (v) => {
      v.z = -0.12 * v.x * v.x;
    };
    put(
      h,
      swell(new THREE.PlaneGeometry(1.5, 2.1, 30, 4), bend),
      mat('#fff', {
        map,
        alphaTest: 0.5,
        roughness: 0.32,
        clearcoat: 0.7,
        side: THREE.DoubleSide,
      }),
      [0, 1.2, 0],
    );
  });
  const stack = (color, n, at) => {
    const h = group(root, at, [0.5, 0, at[0] * -0.06]);
    for (let i = 0; i < n; i++)
      chip(h, color, [Math.sin(i * 2.1) * 0.02, i * 0.088, 0], [0, i * 1.3, 0]);
  };
  stack('#c3122a', 7, [-1.2, -1.3, 0.8]);
  stack('#123fae', 4, [1.25, -1.3, 0.9]);
  stack('#111318', 3, [-0.45, -1.42, 1.3]);
  chip(root, '#111318', [1.45, 1.55, 0.2], [1.1, 0.3, 0.5], 0.8);
  chip(root, '#c3122a', [-1.5, 1.5, -0.3], [0.9, 0.2, -0.7], 0.75);
  chip(root, '#c89a35', [0.35, 1.72, -0.6], [1.2, 0.4, -0.5], 0.6);
  chip(root, '#c89a35', [0.62, -1.15, 1.7], [1.2, 0.4, -0.5], 0.85);
}

const lanternSkin = (a, b) =>
  paint(1024, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, a);
    g.addColorStop(0.5, b);
    g.addColorStop(1, a);
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 512);
    c.fillStyle = 'rgba(120,10,0,.5)';
    c.strokeStyle = 'rgba(120,10,0,.55)';
    c.lineWidth = 11;
    for (let i = 0; i < 4; i++) {
      const x = i * 256 + 128;
      for (let k = 0; k < 8; k++) {
        c.save();
        c.translate(x, 256);
        c.rotate((k * TAU) / 8);
        c.beginPath();
        c.ellipse(0, -46, 19, 40, 0, 0, TAU);
        c.fill();
        c.restore();
      }
      c.beginPath();
      c.arc(x, 256, 104, 0, TAU);
      c.stroke();
    }
  });
function lantern(p, at, s, a, b, k = 1, turn = 0) {
  const g = group(p, at, [0, turn, 0], s),
    pts = [];
  for (let i = 0; i <= 72; i++) {
    const t = i / 72,
      y = Math.cos(t * Math.PI),
      r = Math.sin(t * Math.PI) ** 0.62;
    pts.push([
      0.3 + r * 0.72 - Math.abs(Math.sin(t * Math.PI * 11)) * 0.035,
      -y * 0.86,
    ]);
  }
  const skin = lanternSkin(a, b);
  put(
    g,
    lathe(pts),
    mat('#fff', {
      map: skin,
      emissiveMap: skin,
      emissive: '#fff',
      emissiveIntensity: 0.62 * k,
      roughness: 0.7,
      side: THREE.DoubleSide,
    }),
  ).castShadow = false;
  for (const y of [1, -1]) {
    put(
      g,
      lathe([
        [0, 0],
        [0.36, 0],
        [0.4, 0.05],
        [0.36, 0.1],
        [0.3, 0.16],
        [0, 0.16],
      ]),
      gold,
      [0, y > 0 ? 0.82 : -0.98, 0],
    );
  }
  put(g, new THREE.CylinderGeometry(0.014, 0.014, 4), gold, [0, 2.9, 0]);
  put(g, new THREE.SphereGeometry(0.1, 24, 18), gold, [0, -1.08, 0]);
  for (let i = 0; i < 26; i++) {
    const q = (i / 26) * TAU,
      r = i % 2 ? 0.075 : 0.045;
    put(
      g,
      new THREE.CylinderGeometry(0.011, 0.007, 0.78, 6),
      mat('#ff5a2a', { emissive: '#ff3a10', emissiveIntensity: 0.5 * k }),
      [Math.cos(q) * r, -1.5, Math.sin(q) * r],
      [Math.sin(q) * 0.06, 0, -Math.cos(q) * 0.06],
    );
  }
  flare(g, [0, 0, -0.4], 4.6, b, 0.42 * k);
  if (s > 0.7) {
    const l = new THREE.PointLight('#ff9a48', 3.1, 7);
    l.position.z = 1.6;
    g.add(l);
  }
}
function lanterns(root) {
  lantern(root, [0, 0.1, 0.4], 1.02, '#e8330c', '#ffb23c', 1, 0.25);
  [
    [-1.35, 0.95, -1.6, 0.66, 1],
    [1.45, 1.15, -2.2, 0.68, 0.95],
    [1.62, -0.7, -2.6, 0.55, 0.8],
    [-1.75, -0.75, -3.4, 0.56, 0.7],
    [-0.6, 1.9, -5, 0.5, 0.5],
    [2.6, 0.4, -6, 0.5, 0.45],
    [-3, 0.6, -6, 0.5, 0.45],
    [0.8, 2.3, -7, 0.45, 0.4],
  ].forEach(([x, y, z, s, k], i) =>
    lantern(
      root,
      [x, y, z],
      s,
      i % 2 ? '#c81414' : '#e8330c',
      i % 3 ? '#ff9a30' : '#ffc65a',
      k,
      i,
    ),
  );
  dust(root, 46, '#ffb35a', { size: [0.03, 0.16], k: 0.9 });
}

function octopus(root) {
  const base = new THREE.Color('#7a1ee6'),
    pale = new THREE.Color('#ff8be0'),
    tint = (g, f) => {
      const p = g.attributes.position,
        c = new THREE.Color(),
        out = [];
      for (let i = 0; i < p.count; i++) {
        c.lerpColors(
          base,
          pale,
          clamp(f(p.getX(i), p.getY(i), p.getZ(i)), 0, 1),
        );
        out.push(c.r, c.g, c.b);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3));
      return g;
    };
  const skin = mat('#fff', {
    vertexColors: true,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.16,
    sheen: 1,
    sheenColor: '#ff9df0',
    sheenRoughness: 0.4,
  });
  const spots = (x, y, z) =>
    smoothstep(noise(x * 4.2, y * 4.2, z * 4.2), 0.66, 0.78) * 0.75;
  put(
    root,
    tint(
      swell(new THREE.SphereGeometry(1, 128, 96), (v) => {
        const k =
          1 +
          0.2 * smoothstep(v.y, -0.2, 0.9) -
          0.12 * smoothstep(-v.y, 0.2, 1);
        v.x *= k;
        v.z *= k * 0.94;
        v.y *= 1.12;
      }),
      (x, y, z) => spots(x, y, z) + smoothstep(-y, 0.2, 1.1) * 0.5,
    ),
    skin,
    [0, 0.52, 0],
  );
  for (const s of [-1, 1]) {
    const e = group(root, [s * 0.43, 0.32, 0.86], [0.02, s * 0.28, 0]);
    put(
      e,
      new THREE.SphereGeometry(0.31, 48, 36),
      mat('#fff', { roughness: 0.06, clearcoat: 1 }),
    );
    put(
      e,
      new THREE.SphereGeometry(0.2, 48, 36),
      mat('#ffb21a', {
        roughness: 0.1,
        clearcoat: 1,
        emissive: '#ff8a00',
        emissiveIntensity: 0.4,
      }),
      [-s * 0.03, 0, 0.145],
    );
    put(
      e,
      new THREE.SphereGeometry(0.13, 40, 30),
      mat('#050308', { roughness: 0.03, clearcoat: 1 }),
      [-s * 0.035, 0, 0.235],
    );
    put(e, new THREE.SphereGeometry(0.036, 20, 16), glow('#fff', 2), [
      -s * 0.035 + 0.06,
      0.08,
      0.35,
    ]);
    put(
      e,
      tint(
        new THREE.SphereGeometry(0.345, 48, 30, 0, TAU, 0, Math.PI * 0.42),
        () => 0.12,
      ),
      skin,
      [0, 0.01, 0],
      [-0.12, 0, s * -0.32],
    );
  }
  put(
    root,
    new THREE.TorusGeometry(0.2, 0.03, 16, 40, Math.PI * 0.8),
    mat('#2a0640'),
    [0, 0.0, 0.93],
    [0.25, 0, Math.PI * 1.1],
  );
  const arms = [
    [
      [0.3, -0.35, 0.5],
      [0.75, -0.95, 1.0],
      [1.35, -1.0, 0.9],
      [1.75, -0.45, 0.7],
      [1.55, 0.02, 0.65],
      [1.3, -0.2, 0.7],
    ],
    [
      [0.5, -0.3, 0.2],
      [1.15, -0.55, 0.3],
      [1.75, 0.1, 0.1],
      [1.7, 0.9, 0],
      [1.3, 1.1, 0.1],
      [1.32, 0.78, 0.2],
    ],
    [
      [0.15, -0.4, 0.6],
      [0.35, -1.15, 1.25],
      [0.85, -1.5, 1.5],
      [1.25, -1.35, 1.5],
      [1.15, -1.05, 1.5],
    ],
    [
      [0.5, -0.3, -0.3],
      [1.2, -0.9, -0.5],
      [1.9, -1.2, -0.4],
      [2.2, -0.8, -0.4],
    ],
  ];
  for (const s of [-1, 1])
    arms.forEach((a, i) => {
      const pts = a.map(([x, y, z], n) =>
        V(x * s, y + (s < 0 ? Math.sin(n + i) * 0.07 : 0), z),
      );
      put(
        root,
        tint(
          taper(pts, 0.3, 0.055, 0.75, 140, 30),
          (x, y, z) => spots(x, y, z) + 0.05,
        ),
        skin,
      );
      const path = new THREE.CatmullRomCurve3(pts);
      for (let n = 6; n < 24; n++) {
        const t = n / 25,
          c = path.getPointAt(t),
          r = lerp(0.3, 0.055, t ** 0.75),
          d = put(
            root,
            new THREE.TorusGeometry(r * 0.3, r * 0.13, 12, 24),
            mat('#ffc0ea', { roughness: 0.3, clearcoat: 1 }),
            [c.x - s * r * 0.12, c.y - r * 0.55, c.z + r * 0.78],
            [0.7, 0, 0],
          );
        d.castShadow = false;
      }
    });
  coin(root, [1.3, 0.62, 0.55], [1.2, 0.3, 0.3], 1.35);
  coin(root, [-1.28, 0.66, 0.55], [1.25, -0.2, -0.4], 1.35);
  coin(root, [1.36, -0.02, 1.05], [1.3, 0.1, 0.4], 1.2);
  coin(root, [-1.36, 0.0, 1.05], [1.2, 0, -0.5], 1.2);
  pile(root, 130, { w: 4.6, d: 2, h: 0.75, at: [0, -1.95, 0.7] });
  for (let i = 0; i < 24; i++)
    put(
      root,
      new THREE.SphereGeometry(lerp(0.03, 0.13, rand(i * 3) ** 2), 24, 18),
      mat('#fff', {
        transparent: true,
        opacity: 0.24,
        roughness: 0,
        clearcoat: 1,
        envMapIntensity: 2.4,
      }),
      [(rand(i) - 0.5) * 3.8, rand(i + 9) * 4 - 1.4, rand(i + 4) * 2 - 0.4],
    ).castShadow = false;
}

const rim = (color, k = 1, power = 2.6) =>
  new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: {
      c: { value: new THREE.Color(color).multiplyScalar(k) },
      p: { value: power },
    },
    vertexShader:
      'varying vec3 n, v; void main() { vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader:
      'uniform vec3 c; uniform float p; varying vec3 n, v; void main() { gl_FragColor = vec4(c * pow(1.0 - max(dot(normalize(n), normalize(v)), 0.0), p), 1.0); }',
  });
function comet(root) {
  const g = group(root, [0.35, -0.1, 0.6]);
  const rock = swell(new THREE.IcosahedronGeometry(0.72, 40), (v) => {
    const n = v.clone().normalize();
    const h = fbm(n.x * 2.2 + 4, n.y * 2.2, n.z * 2.2, 5);
    v.multiplyScalar(
      0.72 +
        h * 0.6 -
        0.1 * smoothstep(noise(n.x * 3 + 9, n.y * 3, n.z * 3), 0.6, 0.8),
    );
  });
  const crack = [];
  const p = rock.attributes.position,
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const e = Math.abs(
      fbm(p.getX(i) * 3.4, p.getY(i) * 3.4, p.getZ(i) * 3.4 + 5, 3) - 0.44,
    );
    c.setRGB(3.6, 0.95, 0.16).multiplyScalar(smoothstep(0.04 - e, 0, 0.035));
    crack.push(c.r, c.g, c.b);
  }
  rock.setAttribute('hot', new THREE.Float32BufferAttribute(crack, 3));
  const m = mat('#3a2a2a', { roughness: 0.85, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 hot; varying vec3 vHot;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvHot = hot;',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHot;')
      .replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance += vHot;',
      );
  };
  put(g, rock, m);
  const way = V(-1, 0.78, -0.6).normalize(); // where it came from
  for (let i = 0; i < 90; i++) {
    const t = i / 90,
      w = (1 - t) ** 0.8,
      a = rand(i) * TAU,
      r = rand(i + 40) ** 0.6 * 0.55 * (0.35 + t);
    const at = way.clone().multiplyScalar(t * 4.4);
    flare(
      g,
      [at.x + Math.cos(a) * r, at.y + Math.sin(a) * r, at.z - 0.3],
      lerp(2.4, 0.5, t) * (0.6 + rand(i + 7) * 0.6),
      i % 3 ? '#ff6a1a' : '#ffc25a',
      0.62 * w,
    );
  }
  for (let i = 0; i < 46; i++) {
    const t = rand(i + 70),
      at = way.clone().multiplyScalar(0.6 + t * 3.4),
      r = 0.5 + t * 0.3;
    flare(
      g,
      [at.x + (rand(i) - 0.5) * r, at.y + (rand(i + 3) - 0.5) * r, at.z + 0.3],
      0.05 + rand(i + 5) * 0.09,
      '#ffe2a0',
      1.6,
    );
  }
  flare(g, [0, 0, -0.7], 4.6, '#ff6a20', 1.1);
  const l = new THREE.PointLight('#ff7a2a', 6.6, 9);
  l.position.set(-0.7, 0.7, 1.2);
  g.add(l);
  const planet = paint(1024, 512, (q, w, h) => {
    const d = q.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const b = fbm(x / 210, y / 26 + fbm(x / 120, y / 60, 3) * 2.2, 2, 4),
          k = clamp(b * 1.5 - 0.2, 0, 1);
        d.data.set(
          [lerp(40, 190, k), lerp(34, 120, k), lerp(150, 255, k), 255],
          (y * w + x) * 4,
        );
      }
    q.putImageData(d, 0, 0);
  });
  const o = group(root, [-1.0, -1.35, -1.6], [0.3, 0, 0.34]);
  put(
    o,
    new THREE.SphereGeometry(0.95, 96, 72),
    mat('#fff', { map: planet, roughness: 0.7 }),
  );
  put(o, new THREE.SphereGeometry(1.0, 64, 48), rim('#7a8cff', 1.4, 2.4));
  const band = paint(512, 8, (q) => {
    for (let x = 0; x < 512; x++) {
      q.fillStyle = `rgba(214,204,255,${clamp(fbm(x / 16, 1, 1, 3) * 1.5 - 0.3, 0, 0.9) * Math.sin((x / 512) * Math.PI)})`;
      q.fillRect(x, 0, 1, 8);
    }
  });
  const ring = new THREE.RingGeometry(1.25, 2.0, 160, 1),
    rp = ring.attributes.position,
    uv = ring.attributes.uv;
  for (let i = 0; i < rp.count; i++)
    uv.setXY(i, (Math.hypot(rp.getX(i), rp.getY(i)) - 1.25) / 0.75, 0.5);
  put(
    o,
    ring,
    new THREE.MeshBasicMaterial({
      map: band,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    [0, 0, 0],
    [-Math.PI / 2 + 0.25, 0, 0],
  );
  dust(root, 130, '#cfd6ff', {
    box: [9, 8, 1],
    at: [0, 0, -5],
    size: [0.03, 0.12],
    k: 1.3,
    map: soft,
  });
}

function orchard(root) {
  const glass = (c, deep) =>
    mat(c, {
      roughness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.7,
      emissive: deep,
      emissiveIntensity: 0.32,
      transparent: true,
      opacity: 0.9,
    });
  const apple = swell(new THREE.SphereGeometry(1, 128, 96), (v) => {
    const r = Math.hypot(v.x, v.z),
      k =
        1 +
        0.12 * v.y -
        0.05 * Math.cos(Math.atan2(v.z, v.x) * 5) * smoothstep(-v.y, 0.2, 1);
    v.x *= k;
    v.z *= k;
    v.y = v.y * 0.92 - Math.sign(v.y) * 0.34 * Math.exp(-r * r * 7);
  });
  const pear = swell(new THREE.SphereGeometry(1, 128, 96), (v) => {
    const k = lerp(1.02, 0.5, smoothstep(v.y, -0.15, 0.95));
    v.x *= k;
    v.z *= k;
    v.y =
      v.y * 1.24 -
      (v.y > 0 ? 0.12 : -0.16) * Math.exp(-(v.x * v.x + v.z * v.z) * 9);
  });
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.26, 0.2, 0.3, 0.62, 0, 1);
  leafShape.bezierCurveTo(-0.3, 0.62, -0.26, 0.2, 0, 0);
  const leafGeo = swell(
    new THREE.ExtrudeGeometry(leafShape, {
      depth: 0.02,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 2,
      curveSegments: 40,
    }),
    (v) => {
      v.z += Math.abs(v.x) * 0.5 - v.y * v.y * 0.28;
    },
  );
  const leaf = (p, at, turn, s) => {
    put(
      p,
      leafGeo,
      mat('#f6b73c', { metalness: 1, roughness: 0.28, side: THREE.DoubleSide }),
      at,
      turn,
    ).scale.setScalar(s);
  };
  const hang = (geo, c, deep, at, s, top) => {
    const g = group(root, at, [0.12, 0, at[0] * -0.08], s);
    put(g, geo, glass(c, deep));
    put(g, geo, rim(c, 1.5, 1.7)).castShadow = false;
    const core = flare(g, [0.12, -0.2, 0.9], 1.5, c, 0.9);
    core.renderOrder = 3;
    put(
      g,
      taper(
        [
          V(0, top - 0.2),
          V(0.03, top + 0.25),
          V(-0.02, top + 0.75),
          V(0.08, top + 1.3),
        ],
        0.055,
        0.032,
      ),
      gold,
    );
    leaf(g, [0.02, top + 0.25, 0], [0.2, 0.3, -1.0], 0.85);
    flare(root, [at[0], at[1], at[2] - 1.6], s * 4, c, 0.75);
  };
  hang(apple, '#ff2a5c', '#ff0a3c', [-0.72, 0.12, 0.2], 0.72, 0.62);
  hang(pear, '#ffb01f', '#ff8a00', [0.82, 0.3, -0.3], 0.66, 1.05);
  hang(apple, '#6a4bff', '#3a10ff', [0.22, -0.95, 0.8], 0.56, 0.62);
  put(
    root,
    taper(
      [
        V(-2.4, 1.2, -0.4),
        V(-1.1, 1.62, -0.2),
        V(0.1, 1.5, 0),
        V(1.2, 1.85, -0.2),
        V(2.4, 1.6, -0.4),
      ],
      0.13,
      0.06,
    ),
    gold,
  );
  [
    [-1.5, 1.5, 0, 0.9],
    [-0.5, 1.58, 0.2, -0.6],
    [0.55, 1.62, 0.2, 0.5],
    [1.5, 1.8, 0, -0.9],
    [1.85, 1.7, 0.1, 2.4],
    [-1.95, 1.35, 0.1, 2.2],
  ].forEach(([x, y, z, r], i) => leaf(root, [x, y, z], [0.3, i * 0.5, r], 0.7));
  dust(root, 60, '#b9ffd8', { size: [0.03, 0.2], k: 0.7 });
}

function lighthouse(root) {
  const stripes = paint(64, 1024, (c) => {
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? '#f7f2e8' : '#cf1322';
      c.fillRect(0, i * 171, 64, 172);
    }
  });
  const g = group(root, [0.1, -1.15, 0]);
  put(
    g,
    lathe([
      [0.4, 0],
      [0.37, 0.5],
      [0.3, 1.2],
      [0.26, 1.9],
    ]),
    mat('#fff', { map: stripes, roughness: 0.5, clearcoat: 0.4 }),
  );
  put(
    g,
    lathe([
      [0, 1.9],
      [0.26, 1.88],
      [0.4, 1.96],
      [0.4, 2.02],
      [0, 2.02],
    ]),
    dark,
  );
  put(
    g,
    new THREE.TorusGeometry(0.39, 0.012, 10, 60),
    steel,
    [0, 2.17, 0],
    [Math.PI / 2, 0, 0],
  );
  for (let i = 0; i < 16; i++)
    put(g, new THREE.CylinderGeometry(0.008, 0.008, 0.16), steel, [
      Math.cos((i * TAU) / 16) * 0.39,
      2.1,
      Math.sin((i * TAU) / 16) * 0.39,
    ]);
  put(
    g,
    new THREE.CylinderGeometry(0.19, 0.19, 0.36, 24),
    glow('#ffe9a0', 1.8),
    [0, 2.2, 0],
  ).castShadow = false;
  for (let i = 0; i < 8; i++)
    put(g, new THREE.BoxGeometry(0.018, 0.38, 0.018), dark, [
      Math.cos((i * TAU) / 8) * 0.2,
      2.2,
      Math.sin((i * TAU) / 8) * 0.2,
    ]);
  put(
    g,
    lathe([
      [0.3, 2.38],
      [0.27, 2.46],
      [0.12, 2.6],
      [0.03, 2.66],
      [0.03, 2.78],
      [0, 2.8],
    ]),
    mat('#cf1322', { roughness: 0.25, clearcoat: 1 }),
  );
  for (const [y, a] of [
    [0.65, 0.35],
    [1.35, 0.2],
  ])
    put(
      g,
      new THREE.BoxGeometry(0.09, 0.15, 0.03),
      glow('#ffd27a', 1.8),
      [Math.sin(a) * (0.37 - y * 0.055), y, Math.cos(a) * (0.375 - y * 0.055)],
      [0, a, 0],
    );
  const ray = paint(1024, 256, (c) => {
    const d = c.createImageData(1024, 256);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 1024; x++) {
        const t = x / 1024,
          w = lerp(0.06, 0.95, t),
          e = Math.abs(y - 128) / 128 / w,
          a =
            (1 - smoothstep(e, 0.35, 1)) *
            (1 - t) ** 1.5 *
            (0.75 + fbm(x / 60, y / 26, 1) * 0.5);
        d.data.set([255, 238, 180, a * 255], (y * 1024 + x) * 4);
      }
    c.putImageData(d, 0, 0);
  });
  for (const [turn, k, w] of [
    [Math.PI - 0.16, 1.5, 5.4],
    [0.12, 1, 4.6],
  ]) {
    const h = group(g, [0, 2.2, 0.1], [0, 0, turn]);
    put(
      h,
      new THREE.PlaneGeometry(w, 2.3),
      new THREE.MeshBasicMaterial({
        map: ray,
        color: new THREE.Color(k, k, k),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      [w / 2, 0, 0],
    ).castShadow = false;
  }
  flare(g, [0, 2.2, 0.4], 2.6, '#ffdf90', 1.1);
  const l = new THREE.PointLight('#ffdc90', 2.6, 8);
  l.position.set(0, 2.2, 1);
  g.add(l);
  const cliff = swell(new THREE.IcosahedronGeometry(1, 30), (v) => {
    const n = v.clone().normalize(),
      h = fbm(n.x * 2.6 + 2, n.y * 2.6, n.z * 2.6, 5);
    v.multiplyScalar(0.72 + h * 0.85);
    v.y = Math.min(v.y * 0.75, 0.42 + h * 0.12);
    v.x *= 1.35;
  });
  put(
    root,
    cliff,
    mat('#2b2f3c', { roughness: 0.55, flatShading: true, clearcoat: 0.5 }),
    [0.1, -1.55, 0],
  );
  const sea = new THREE.PlaneGeometry(16, 9, 320, 180);
  swell(sea, (v) => {
    const a = v.x,
      b = v.y;
    const r =
      1 - Math.abs(Math.sin(a * 0.9 + b * 0.5 + fbm(a * 0.5, b * 0.5, 1) * 4));
    v.z =
      r ** 2 * 0.5 +
      (1 - Math.abs(Math.sin(a * 2.3 - b * 1.1 + noise(a, b, 3) * 3))) ** 2 *
        0.16 +
      fbm(a * 3, b * 3, 2) * 0.16;
  });
  put(
    root,
    sea,
    mat('#0a4a78', { roughness: 0.14, clearcoat: 1, envMapIntensity: 1.3 }),
    [0, -2.35, 1],
    [-1.3, 0, 0],
  );
  for (let i = 0; i < 34; i++)
    flare(
      root,
      [
        0.1 + (rand(i) - 0.5) * 3.2,
        -1.75 + rand(i + 5) ** 2 * 0.8,
        0.7 + rand(i + 2) * 0.7,
      ],
      0.35 + rand(i + 9) * 0.7,
      '#cfeaff',
      0.34,
      puff,
    );
  for (let i = 0; i < 26; i++)
    flare(
      root,
      [(rand(i + 60) - 0.5) * 11, 0.7 + rand(i + 31) * 2.6, -3 - rand(i) * 2],
      2 + rand(i + 8) * 2.6,
      i % 3 ? '#5b7fb8' : '#a9c4ea',
      0.32,
      puff,
    );
}

function crab(root) {
  const shell = mat('#e3190c', {
      roughness: 0.3,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
    }),
    pale = mat('#ff8a4a', { roughness: 0.4, clearcoat: 0.8 });
  const body = swell(new THREE.SphereGeometry(1, 128, 96), (v) => {
    const a = v.clone();
    v.x *= 1.16 + 0.1 * a.y;
    v.y *= a.y > 0 ? 0.7 : 0.55;
    v.z *= 0.82;
    const b =
      smoothstep(noise(a.x * 5, a.y * 5, a.z * 5), 0.62, 0.8) *
      smoothstep(a.y, 0, 0.6) *
      0.06;
    v.multiplyScalar(1 + b);
  });
  put(root, body, shell, [0, -0.35, 0]);
  put(
    root,
    new THREE.SphereGeometry(0.93, 80, 60),
    pale,
    [0, -0.44, 0.12],
  ).scale.set(1.08, 0.5, 0.82);
  put(
    root,
    new THREE.TorusGeometry(0.3, 0.032, 16, 50, Math.PI * 0.86),
    mat('#3a0403'),
    [0, -0.36, 0.87],
    [0.12, 0, Math.PI * 1.07],
  );
  for (const s of [-1, 1]) {
    put(
      root,
      taper([V(s * 0.38, 0.0, 0.5), V(s * 0.42, 0.3, 0.68)], 0.1, 0.085),
      shell,
    );
    const e = group(root, [s * 0.42, 0.36, 0.72], [0, s * 0.12, 0]);
    put(
      e,
      new THREE.SphereGeometry(0.23, 48, 36),
      mat('#fff', { roughness: 0.06, clearcoat: 1 }),
    );
    put(
      e,
      new THREE.SphereGeometry(0.13, 40, 30),
      mat('#050308', { roughness: 0.03, clearcoat: 1 }),
      [-s * 0.03, -0.01, 0.13],
    );
    put(e, new THREE.SphereGeometry(0.034, 18, 14), glow('#fff', 2), [
      -s * 0.03 + 0.055,
      0.07,
      0.235,
    ]);
    put(
      root,
      taper(
        [
          V(s * 0.9, -0.35, 0.35),
          V(s * 1.4, -0.3, 0.6),
          V(s * 1.52, 0.15, 0.6),
        ],
        0.17,
        0.13,
      ),
      shell,
    );
    const c = group(root, [s * 1.5, 0.35, 0.62], [0, 0, s * -0.12]);
    put(c, new THREE.SphereGeometry(0.33, 48, 36), shell).scale.set(
      1,
      1.1,
      0.8,
    );
    const fang = (pts, r) =>
      put(
        c,
        taper(
          pts.map(([x, y]) => V(x * s, y, 0)),
          r,
          0.02,
          1.3,
        ),
        shell,
      );
    fang(
      [
        [0.12, 0.1],
        [0.34, 0.5],
        [0.22, 0.95],
        [-0.16, 1.12],
      ],
      0.27,
    );
    fang(
      [
        [-0.14, 0.12],
        [-0.36, 0.42],
        [-0.36, 0.74],
        [-0.2, 0.92],
      ],
      0.19,
    );
    for (let i = 0; i < 3; i++)
      put(
        root,
        taper(
          [
            V(s * 0.8, -0.55, 0.3 - i * 0.3),
            V(s * (1.35 + i * 0.16), -0.42 - i * 0.05, 0.35 - i * 0.35),
            V(s * (1.62 + i * 0.16), -1.15, 0.5 - i * 0.3),
          ],
          0.13,
          0.03,
        ),
        shell,
      );
  }
  const k = group(root, [0, 0.62, -0.05], [0.12, 0, -0.1], 1.12);
  put(
    k,
    lathe([
      [0.5, -0.16],
      [0.53, -0.14],
      [0.53, 0.02],
      [0.5, 0.04],
      [0.47, 0.02],
      [0.47, -0.14],
      [0.5, -0.16],
    ]),
    gold,
  );
  const spike = new THREE.Shape();
  spike.moveTo(-0.17, 0);
  spike.quadraticCurveTo(-0.05, 0.16, 0, 0.5);
  spike.quadraticCurveTo(0.05, 0.16, 0.17, 0);
  const sg = new THREE.ExtrudeGeometry(spike, {
    depth: 0.03,
    bevelSize: 0.012,
    bevelThickness: 0.012,
  });
  for (let i = 0; i < 9; i++) {
    const h = group(k, [0, 0.02, 0], [0, (i * TAU) / 9, 0]);
    put(h, sg, gold, [0, 0, 0.48], [0.18, 0, 0]);
    put(h, new THREE.SphereGeometry(0.052, 24, 18), gold, [0, 0.53, 0.575]);
    put(
      h,
      new THREE.OctahedronGeometry(0.06, 1),
      mat(i % 2 ? '#12a5ff' : '#ff1744', {
        roughness: 0.02,
        clearcoat: 1,
        emissive: i % 2 ? '#0566c8' : '#b0002a',
        emissiveIntensity: 0.7,
      }),
      [0, -0.08, 0.535],
    );
  }
  put(
    k,
    new THREE.SphereGeometry(0.46, 48, 24, 0, TAU, 0, Math.PI / 2),
    mat('#8c0f3c', { roughness: 0.8, sheen: 1, sheenColor: '#ff6b9a' }),
    [0, -0.02, 0],
  ).scale.y = 0.75;
  pile(root, 150, { w: 5.4, d: 2.4, h: 0.6, at: [0, -1.55, 0.3], seed: 3 });
}

function moth(root) {
  const wing = (up) => {
    const s = new THREE.Shape();
    if (up) {
      s.moveTo(0.02, -0.12);
      s.bezierCurveTo(0.3, 0.42, 1.0, 1.0, 1.78, 0.98);
      s.bezierCurveTo(1.92, 0.86, 1.74, 0.58, 1.66, 0.36);
      s.bezierCurveTo(1.55, 0.02, 1.2, -0.1, 0.8, -0.18);
      s.bezierCurveTo(0.5, -0.24, 0.2, -0.24, 0.02, -0.12);
    } else {
      s.moveTo(0.02, -0.1);
      s.bezierCurveTo(0.5, -0.12, 1.1, -0.2, 1.18, -0.52);
      s.bezierCurveTo(1.2, -0.86, 0.86, -1.06, 0.62, -1.02);
      s.bezierCurveTo(0.34, -0.98, 0.14, -0.6, 0.02, -0.1);
    }
    return s;
  };
  const skin = (up) =>
    paint(1024, 1024, (c) => {
      const X = (x) => (x / 2) * 1024,
        Y = (y) => 1024 - ((y + 1.1) / 2.2) * 1024;
      const g = c.createRadialGradient(X(0), Y(0), 20, X(0), Y(0), 980);
      g.addColorStop(0, '#7a3a12');
      g.addColorStop(0.3, '#d99a4a');
      g.addColorStop(0.6, '#f3d9a4');
      g.addColorStop(0.82, '#a4632c');
      g.addColorStop(1, '#3a1a0c');
      c.fillStyle = g;
      c.fillRect(0, 0, 1024, 1024);
      for (const [r, w, col] of [
        [500, 24, '#5a270f'],
        [548, 9, '#fff0cc'],
        [760, 34, '#4a1f0d'],
        [812, 9, '#ffcf80'],
      ]) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        for (let a = -1.8; a < 1.6; a += 0.02) {
          const q = r + Math.sin(a * 26) * 10;
          c.lineTo(X(0) + Math.cos(a) * q, Y(0) - Math.sin(a) * q);
        }
        c.stroke();
      }
      c.strokeStyle = 'rgba(70,28,10,.55)';
      c.lineWidth = 5;
      for (let i = 0; i < 13; i++) {
        const a = up ? -0.18 + i * 0.075 : -1.5 + i * 0.11;
        c.beginPath();
        c.moveTo(X(0), Y(0));
        c.quadraticCurveTo(
          X(0) + Math.cos(a + 0.1) * 420,
          Y(0) - Math.sin(a + 0.1) * 420,
          X(0) + Math.cos(a) * 1000,
          Y(0) - Math.sin(a) * 1000,
        );
        c.stroke();
      }
      const [ex, ey, er] = up ? [1.22, 0.5, 92] : [0.8, -0.6, 78];
      for (const [k, col] of [
        [1.35, '#2a0f08'],
        [1.12, '#ffd27a'],
        [0.86, '#e2560e'],
        [0.58, '#14060a'],
      ]) {
        c.fillStyle = col;
        c.beginPath();
        c.arc(X(ex), Y(ey), er * k, 0, TAU);
        c.fill();
      }
      c.fillStyle = '#bfe6ff';
      c.beginPath();
      c.arc(X(ex) - er * 0.16, Y(ey) - er * 0.18, er * 0.17, 0, TAU);
      c.fill();
      for (let i = 0; i < 5000; i++) {
        c.fillStyle = `rgba(${rand(i) > 0.5 ? '255,232,190' : '50,18,6'},.1)`;
        c.fillRect(rand(i + 0.1) * 1024, rand(i + 0.2) * 1024, 2, 14);
      }
    });
  const g = group(root, [0, 0.35, 0], [-0.1, 0, 0]);
  for (const s of [-1, 1])
    for (const up of [false, true]) {
      const geo = new THREE.ExtrudeGeometry(wing(up), {
          depth: 0.012,
          bevelEnabled: true,
          bevelSize: 0.008,
          bevelThickness: 0.006,
          bevelSegments: 1,
          curveSegments: 60,
        }),
        p = geo.attributes.position,
        uv = geo.attributes.uv;
      for (let i = 0; i < p.count; i++)
        uv.setXY(i, p.getX(i) / 2, (p.getY(i) + 1.1) / 2.2);
      const map = skin(up);
      const h = group(
        g,
        [s * 0.05, 0, up ? 0.05 : -0.03],
        [0, s * (up ? -0.34 : -0.2), 0],
      );
      h.scale.x = s;
      put(
        h,
        geo,
        mat('#fff', {
          map,
          roughness: 0.75,
          sheen: 1,
          sheenColor: '#ffce8a',
          side: THREE.DoubleSide,
          emissiveMap: map,
          emissive: '#ff9a3c',
          emissiveIntensity: 0.16,
        }),
      );
    }
  const fur = mat('#c98b45', { roughness: 1, sheen: 1, sheenColor: '#ffe0b0' });
  put(g, new THREE.SphereGeometry(0.2, 40, 30), fur, [0, 0.08, 0.1]).scale.set(
    1,
    1.4,
    1,
  );
  put(
    g,
    taper([V(0, -0.1, 0.1), V(0, -0.5, 0.12), V(0, -0.98, 0.04)], 0.17, 0.05),
    fur,
  );
  put(g, new THREE.SphereGeometry(0.13, 32, 24), fur, [0, 0.4, 0.14]);
  const hair = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.011, 0.17, 5),
      mat('#f0c888', { roughness: 1 }),
      1500,
    ),
    m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    n = V(0, 0);
  for (let i = 0; i < 1500; i++) {
    const a = rand(i) * TAU,
      y = 0.5 - rand(i + 0.4) * 1.35,
      r = y > 0.28 ? 0.12 : lerp(0.2, 0.09, clamp((0.28 - y) / 1.1, 0, 1));
    n.set(Math.cos(a), -0.5, Math.sin(a)).normalize();
    m4.compose(
      V(Math.cos(a) * r, y, 0.1 + Math.sin(a) * r),
      q.setFromUnitVectors(V(0, 1), n),
      V(1, 1, 1),
    );
    hair.setMatrixAt(i, m4);
  }
  g.add(hair);
  for (const s of [-1, 1]) {
    put(
      g,
      new THREE.SphereGeometry(0.052, 24, 18),
      mat('#120507', { roughness: 0.02, clearcoat: 1 }),
      [s * 0.085, 0.42, 0.24],
    );
    const pts = [
      V(s * 0.05, 0.5, 0.16),
      V(s * 0.2, 0.85, 0.24),
      V(s * 0.52, 1.12, 0.26),
    ];
    put(g, taper(pts, 0.018, 0.007), fur);
    const path = new THREE.CatmullRomCurve3(pts);
    for (let i = 3; i < 22; i++) {
      const c = path.getPointAt(i / 22),
        l = 0.16 * Math.sin((i / 22) * Math.PI) + 0.03;
      for (const d of [-1, 1])
        put(
          g,
          new THREE.CylinderGeometry(0.004, 0.003, l),
          fur,
          [c.x + (d * l) / 2.6, c.y + (d * -s * l) / 5, c.z],
          [0, 0, d * -1.1],
        ).castShadow = false;
    }
  }
  const f = group(root, [0, -1.5, 0.95]);
  const drop = (w, h) =>
    lathe(
      Array.from({ length: 40 }, (_, i) => {
        const t = i / 39;
        return [Math.sin(t * Math.PI) ** 0.9 * w * (1 - t * 0.62), t * h];
      }),
      48,
    );
  put(
    f,
    drop(0.3, 1.25),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.2, 0.62, 0.08),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  ).castShadow = false;
  put(
    f,
    drop(0.2, 0.92),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(3, 1.7, 0.4),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  ).castShadow = false;
  put(f, drop(0.1, 0.5), glow('#fff1c0', 2.4)).castShadow = false;
  put(
    f,
    new THREE.CylinderGeometry(0.34, 0.36, 1, 48),
    mat('#ffe3b5', {
      roughness: 0.4,
      emissive: '#ff8a2a',
      emissiveIntensity: 0.35,
    }),
    [0, -0.55, 0],
  );
  flare(f, [0, 0.5, 0], 4.2, '#ff8a2a', 0.75);
  const l = new THREE.PointLight('#ff9a40', 5.7, 9);
  l.position.set(0, 0.7, 0.9);
  f.add(l);
  dust(root, 70, '#ffa040', {
    box: [4.4, 4.4, 2],
    size: [0.02, 0.1],
    k: 1.8,
    map: soft,
  });
}

function vault(root) {
  const brushed = paint(1024, 1024, (c) => {
    c.fillStyle = '#808080';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 1400; i++) {
      c.strokeStyle = `rgba(${rand(i) > 0.5 ? '255,255,255' : '0,0,0'},.13)`;
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(
        512,
        512,
        rand(i + 0.3) * 720,
        rand(i + 0.6) * TAU,
        rand(i + 0.6) * TAU + 1.8,
      );
      c.stroke();
    }
  });
  brushed.colorSpace = THREE.NoColorSpace;
  const plate = mat('#93a4bf', {
      metalness: 1,
      roughness: 0.34,
      bumpMap: brushed,
      bumpScale: 0.7,
      side: THREE.DoubleSide,
    }),
    rich = gold.clone(),
    face = (p, pts, m, z = 0) =>
      put(p, lathe(pts, 128).rotateX(Math.PI / 2), m, [0, 0, z]);
  rich.side = THREE.DoubleSide;
  put(
    root,
    new THREE.CircleGeometry(1.32, 80),
    glow('#ffb030', 1.1),
    [0.1, 0, -0.9],
  ).castShadow = false;
  flare(root, [0.5, 0, -0.4], 6, '#ffb030', 0.8);
  face(
    root,
    [
      [1.36, -0.5],
      [1.36, 0.1],
      [1.46, 0.2],
      [1.78, 0.2],
      [1.86, 0.1],
      [1.86, -0.5],
    ],
    plate,
    -0.5,
  );
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16;
    put(root, new THREE.SphereGeometry(0.07, 24, 18), gold, [
      Math.cos(a) * 1.62,
      Math.sin(a) * 1.62,
      -0.29,
    ]);
  }
  const d = group(root, [-1.34, 0, -0.1], [0, -0.5, 0]),
    o = group(d, [1.3, 0, 0]);
  face(
    o,
    [
      [0, 0.2],
      [0.62, 0.2],
      [0.66, 0.26],
      [0.78, 0.26],
      [0.82, 0.2],
      [1.06, 0.2],
      [1.1, 0.27],
      [1.22, 0.27],
      [1.3, 0.16],
      [1.3, -0.3],
      [0, -0.3],
    ],
    plate,
  );
  face(
    o,
    [
      [0.66, 0.262],
      [0.72, 0.285],
      [0.78, 0.262],
    ],
    rich,
  );
  face(
    o,
    [
      [1.1, 0.27],
      [1.16, 0.3],
      [1.22, 0.27],
    ],
    rich,
  );
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    put(
      o,
      new THREE.CylinderGeometry(0.075, 0.075, 0.07, 6),
      steel,
      [Math.cos(a) * 0.94, Math.sin(a) * 0.94, 0.22],
      [Math.PI / 2, 0, 0],
    );
    put(
      o,
      new THREE.CylinderGeometry(0.07, 0.07, 0.3, 32),
      steel,
      [Math.cos(a + 0.26) * 1.38, Math.sin(a + 0.26) * 1.38, -0.05],
      [0, 0, a + 0.26 - Math.PI / 2],
    );
  }
  for (let i = 0; i < 5; i++) {
    const h = group(o, [0, 0, 0.42], [0, 0, (i * TAU) / 5 + 0.3]);
    put(
      h,
      new THREE.CylinderGeometry(0.032, 0.045, 0.54, 24),
      gold,
      [0, 0.29, 0],
    );
    put(h, new THREE.SphereGeometry(0.085, 32, 24), gold, [0, 0.6, 0]);
  }
  put(o, new THREE.TorusGeometry(0.42, 0.036, 20, 90), gold, [0, 0, 0.42]);
  face(
    o,
    [
      [0, 0.56],
      [0.07, 0.55],
      [0.15, 0.48],
      [0.17, 0.4],
      [0.17, 0.2],
    ],
    rich,
  );
  for (let i = 0; i < 20; i++) {
    const a = rand(i) * 1.7 - 0.85,
      r = 0.5 + rand(i + 2) * 1.5;
    coin(
      root,
      [0.55 + Math.cos(a) * r * 0.85, Math.sin(a) * r, 0.2 + rand(i + 4) * 1.4],
      [rand(i + 5) * 3, rand(i + 6) * 3, rand(i + 7) * 3],
      0.8 + rand(i + 8) * 0.5,
    );
  }
  const l = new THREE.PointLight('#ffb640', 8.8, 8);
  l.position.set(1, 0.2, 0.2);
  root.add(l);
  dust(root, 40, '#ffd27a', {
    box: [4, 4, 2],
    at: [0.6, 0, 1],
    size: [0.02, 0.13],
    k: 1.2,
  });
}

function train(root) {
  const g = group(root, [0.1, -0.15, 0], [0.04, -0.42, 0]),
    paintwork = mat('#0c3f35', {
      metalness: 0.3,
      roughness: 0.26,
      clearcoat: 1,
    }),
    black = mat('#15171c', { metalness: 0.7, roughness: 0.36 }),
    red = mat('#b3131b', { roughness: 0.3, clearcoat: 1 }),
    z = (pts, m, at = [0, 0, 0]) =>
      put(g, lathe(pts, 96).rotateX(Math.PI / 2), m, at);
  z(
    [
      [0.86, -6],
      [0.86, 0],
      [0.9, 0.02],
      [0.9, 0.1],
      [0.84, 0.14],
      [0.6, 0.2],
      [0.3, 0.25],
      [0, 0.26],
    ],
    black,
  );
  z(
    [
      [0.872, -5],
      [0.872, -0.6],
    ],
    paintwork,
  );
  for (const q of [-0.62, -1.7, -2.8])
    z(
      [
        [0.87, q - 0.05],
        [0.9, q - 0.04],
        [0.9, q + 0.04],
        [0.87, q + 0.05],
      ],
      gold,
    );
  z(
    [
      [0.86, 0.1],
      [0.92, 0.07],
      [0.86, 0.02],
    ],
    gold,
  );
  z(
    [
      [0.1, 0.24],
      [0.1, 0.32],
      [0.05, 0.36],
      [0, 0.36],
    ],
    gold,
  );
  for (let i = 0; i < 12; i++)
    put(g, new THREE.SphereGeometry(0.03, 16, 12), steel, [
      Math.cos((i * TAU) / 12) * 0.74,
      Math.sin((i * TAU) / 12) * 0.74,
      0.17,
    ]);
  put(
    g,
    lathe([
      [0.2, 0],
      [0.19, 0.4],
      [0.24, 0.52],
      [0.3, 0.56],
      [0.3, 0.62],
      [0.22, 0.62],
      [0.18, 0.5],
    ]),
    black,
    [0, 0.82, -0.4],
  );
  put(
    g,
    new THREE.TorusGeometry(0.29, 0.024, 14, 60),
    gold,
    [0, 1.41, -0.4],
    [Math.PI / 2, 0, 0],
  );
  put(
    g,
    lathe([
      [0.3, 0],
      [0.3, 0.2],
      [0.22, 0.38],
      [0, 0.44],
    ]),
    gold,
    [0, 0.8, -1.5],
  );
  const lamp = group(g, [0, 1.02, 0.05]);
  put(
    lamp,
    lathe([
      [0, -0.24],
      [0.2, -0.22],
      [0.25, 0.0],
      [0.27, 0.12],
      [0.23, 0.13],
    ]).rotateX(Math.PI / 2),
    gold,
  );
  put(
    lamp,
    new THREE.CircleGeometry(0.225, 48),
    glow('#fff2c4', 2),
    [0, 0, 0.1],
  ).castShadow = false;
  put(g, new THREE.BoxGeometry(2.1, 0.3, 0.16), red, [0, -0.92, 0.12]);
  for (const s of [-1, 1]) {
    put(
      g,
      lathe([
        [0.07, 0],
        [0.07, 0.26],
        [0.2, 0.3],
        [0.21, 0.35],
        [0, 0.38],
      ]).rotateX(Math.PI / 2),
      steel,
      [s * 0.78, -0.9, 0.2],
    );
    put(g, new THREE.SphereGeometry(0.085, 24, 18), glow('#ff3a20', 2.2), [
      s * 0.95,
      -0.68,
      0.2,
    ]).castShadow = false;
    for (let k = 0; k < 3; k++) {
      const w = group(
        g,
        [s * 0.88, -1.12, -0.7 - k * 1.15],
        [0, Math.PI / 2, 0],
      );
      put(w, new THREE.TorusGeometry(0.46, 0.06, 18, 70), black);
      put(w, new THREE.TorusGeometry(0.4, 0.03, 14, 60), red);
      for (let i = 0; i < 10; i++)
        put(
          w,
          new THREE.CylinderGeometry(0.018, 0.026, 0.4),
          red,
          [Math.cos((i * TAU) / 10) * 0.2, Math.sin((i * TAU) / 10) * 0.2, 0],
          [0, 0, (i * TAU) / 10 - Math.PI / 2],
        );
    }
    put(g, new THREE.BoxGeometry(0.07, 0.09, 3.4), steel, [
      s * 0.98,
      -1.14,
      -1.8,
    ]);
    put(g, new THREE.BoxGeometry(0.09, 0.1, 14), steel, [s * 0.72, -1.66, -3]);
  }
  for (let i = -5; i <= 5; i++)
    put(
      g,
      taper(
        [
          V(i * 0.17, -1.04, 0.24),
          V(i * 0.16, -1.38, 0.62 - Math.abs(i) * 0.075),
        ],
        0.03,
        0.026,
      ),
      red,
    );
  for (let i = 0; i < 12; i++)
    put(g, new THREE.BoxGeometry(2.1, 0.09, 0.24), mat('#2a1a14'), [
      0,
      -1.76,
      1.6 - i * 0.6,
    ]);
  put(g, new THREE.BoxGeometry(1.8, 1.5, 1.2), paintwork, [0, 0.35, -4.4]);
  put(
    g,
    new THREE.PlaneGeometry(60, 60),
    mat('#4d5f92', { roughness: 0.95 }),
    [0, -1.82, -8],
    [-Math.PI / 2, 0, 0],
  );
  const f = lamp.localToWorld(V(0, 0, 0.3));
  root.worldToLocal(f);
  flare(root, [f.x, f.y, f.z + 0.4], 4.4, '#ffe6a0', 1.0);
  flare(root, [f.x, f.y, f.z + 0.5], 1.4, '#fff', 1);
  const l = new THREE.PointLight('#ffe0a0', 4.0, 9);
  l.position.set(f.x - 0.4, f.y - 0.3, f.z + 1.2);
  root.add(l);
  for (let i = 0; i < 40; i++) {
    const t = i / 40;
    flare(
      root,
      [
        0.25 + t * 2.4 + (rand(i) - 0.5) * 0.7,
        1.35 + t * 1.1 + (rand(i + 3) - 0.5) * 0.7,
        -0.5 - t * 2,
      ],
      0.7 + t * 1.8,
      '#cdd9f2',
      0.36 * (1 - t * 0.5),
      puff,
    );
    flare(
      root,
      [
        (rand(i + 11) - 0.5) * 3.4,
        -1.5 + rand(i + 13) * 0.5,
        0.3 + rand(i + 15),
      ],
      0.6 + rand(i + 17) * 0.8,
      '#b9c8e8',
      0.2,
      puff,
    );
  }
  dust(root, 110, '#fff', {
    box: [6, 6, 4],
    at: [0, 0.4, 0.8],
    size: [0.02, 0.09],
    k: 1.1,
    map: soft,
  });
}

function dice(root) {
  const body = (c, e) =>
      mat(c, {
        roughness: 0.12,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        emissive: e,
        emissiveIntensity: 0.4,
      }),
    looks = [
      [body('#4a08f0', '#3a00c8'), glow('#fff', 1.05)],
      [gold, mat('#2a1400', { roughness: 0.3 })],
      [body('#f5084f', '#a80038'), glow('#fff', 1.05)],
    ],
    cube = new RoundedBoxGeometry(1, 1, 1, 8, 0.16),
    pip = new THREE.SphereGeometry(0.1, 28, 20),
    q = 0.25;
  const spots = {
    1: [[0, 0]],
    2: [
      [-q, q],
      [q, -q],
    ],
    3: [
      [-q, q],
      [0, 0],
      [q, -q],
    ],
    4: [
      [-q, q],
      [q, q],
      [-q, -q],
      [q, -q],
    ],
    5: [
      [-q, q],
      [q, q],
      [0, 0],
      [-q, -q],
      [q, -q],
    ],
    6: [
      [-q, q],
      [-q, 0],
      [-q, -q],
      [q, q],
      [q, 0],
      [q, -q],
    ],
  };
  const sides = [
    [1, [0, 0, 0]],
    [6, [0, Math.PI, 0]],
    [2, [0, Math.PI / 2, 0]],
    [5, [0, -Math.PI / 2, 0]],
    [3, [-Math.PI / 2, 0, 0]],
    [4, [Math.PI / 2, 0, 0]],
  ];
  [
    [-0.62, 0.32, 0.7, 1.12, [0.55, 0.6, 0.25], 0],
    [0.82, -0.12, 0.9, 0.98, [0.5, -0.65, -0.3], 1],
    [0.42, 1.12, -0.3, 0.8, [0.9, 0.5, 0.6], 2],
    [-1.35, 1.25, -0.8, 0.66, [0.3, 1.1, 0.2], 1],
    [1.6, 1.0, -1.1, 0.62, [1.1, 0.3, 0.9], 0],
    [-0.35, -0.95, 1.1, 0.72, [0.4, -0.5, 0.9], 2],
    [-1.6, -0.55, -0.4, 0.6, [0.7, 0.9, 1.2], 0],
    [1.55, -1.1, -0.2, 0.66, [1.3, 0.2, 0.4], 2],
    [-0.4, 1.75, -1.8, 0.5, [0.2, 0.7, 0.3], 0],
  ].forEach(([x, y, z, s, r, k]) => {
    const g = group(root, [x, y, z], r, s);
    put(g, cube, looks[k][0]);
    sides.forEach(([n, t]) => {
      const f = group(g, [0, 0, 0], t);
      spots[n].forEach(([a, b]) => {
        const o = put(f, pip, looks[k][1], [a, b, 0.485]);
        o.scale.z = 0.26;
        o.castShadow = false;
      });
    });
  });
  dust(root, 60, '#e3b8ff', { size: [0.03, 0.2], k: 0.9 });
}

// ── Rendering ──────────────────────────────────────────────────────────
// Each look: middle and edge of the backdrop, its rays, the key and the two rim lights.
const looks = {
  roulette: [
    roulette,
    '#0f7a55',
    '#010f0c',
    '#58ffbf',
    '#fff0d8',
    '#ffb44a',
    '#1effb0',
  ],
  blackjack: [
    blackjack,
    '#1a56e8',
    '#020718',
    '#7fb0ff',
    '#fff4e6',
    '#4a8cff',
    '#ff4a6a',
  ],
  lanterns: [
    lanterns,
    '#7a1236',
    '#0a0212',
    '#ff7a4a',
    '#ffd9b0',
    '#ff5a2a',
    '#8a3aff',
  ],
  octopus: [
    octopus,
    '#0aa9c4',
    '#01112c',
    '#a8fbff',
    '#fff0ff',
    '#3affea',
    '#ff5ad0',
  ],
  comet: [
    comet,
    '#2a2496',
    '#03020f',
    '#6a6aff',
    '#dfe4ff',
    '#6a7aff',
    '#ff7a2a',
  ],
  orchard: [
    orchard,
    '#0fa86a',
    '#01140f',
    '#aaffd0',
    '#fff8e6',
    '#6affc0',
    '#ffd06a',
  ],
  lighthouse: [
    lighthouse,
    '#2a6fb8',
    '#030a20',
    '#7ab8ff',
    '#cfe2ff',
    '#6ab0ff',
    '#ff9a5a',
  ],
  crab: [
    crab,
    '#ff8a1e',
    '#4a0806',
    '#ffd98a',
    '#fff2dc',
    '#ffb03a',
    '#ff3a6a',
  ],
  moth: [
    moth,
    '#5a2608',
    '#060202',
    '#ff9a4a',
    '#ffdcb0',
    '#ff8a2a',
    '#5a4aff',
  ],
  vault: [
    vault,
    '#2c4470',
    '#03060f',
    '#ffcf6a',
    '#e6eeff',
    '#6a9cff',
    '#ffb03a',
  ],
  train: [
    train,
    '#28306e',
    '#03040f',
    '#8a9cff',
    '#dfe6ff',
    '#5a7cff',
    '#ff8a5a',
  ],
  dice: [
    dice,
    '#7a1cf0',
    '#0c0226',
    '#e09cff',
    '#fff0ff',
    '#b45aff',
    '#ff5a9c',
  ],
};
const renderer = new THREE.WebGLRenderer({
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const studio = (() => {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#0b0c12');
  const pane = (w, h, at, k, c = '#fff') => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(c).multiplyScalar(k),
        side: THREE.DoubleSide,
      }),
    );
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  pane(7, 4, [0, 8, 3], 9);
  pane(2, 8, [-8, 2, 2], 6);
  pane(2, 8, [8, 2, 1], 5);
  pane(5, 2, [3, 4, 8], 5);
  pane(12, 3, [0, -7, 3], 0.8);
  pane(3, 3, [-5, 5, 6], 5);
  return new THREE.PMREMGenerator(renderer).fromScene(s, 0.02).texture;
})();

/** One game as a picture, `w` by `h` CSS pixels, drawn at `k` times that. */
export function render(name, w, h, { at = [0, 0], size = 1, k = 4 } = {}) {
  const [build, inner, outer, rays, key, left, right] = looks[name],
    scene = new THREE.Scene(),
    aspect = w / h,
    camera = new THREE.PerspectiveCamera(26, aspect, 0.1, 80);
  camera.position.set(0, 0, 2.5 / Math.tan(THREE.MathUtils.degToRad(13)));
  scene.environment = studio;
  scene.environmentIntensity = 0.42;
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        a: { value: new THREE.Color(inner) },
        b: { value: new THREE.Color(outer) },
        r: { value: new THREE.Color(rays) },
        c: { value: new THREE.Vector2(at[0] / (2.5 * aspect), at[1] / 2.5) },
        q: { value: aspect },
      },
      vertexShader:
        'varying vec2 p; void main() { p = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: `uniform vec3 a, b, r; uniform vec2 c; uniform float q; varying vec2 p; float h(float n) { return fract(sin(n * 91.7) * 4375.5); } float s(float x) { float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.0), f * f * (3.0 - 2.0 * f)); }
    void main() { vec2 d = (p - c) * vec2(q, 1.0); float l = length(d), t = atan(d.y, d.x) + 3.1416; float k = pow(s(t * 5.0), 3.0) * 0.7 + pow(s(t * 11.0 + 4.0), 4.0) * 0.5; vec3 col = mix(a * 0.85, b, smoothstep(0.0, 1.35, l)); col += r * k * 0.16 * smoothstep(1.7, 0.25, l); gl_FragColor = vec4(col, 1.0); }`,
    }),
  );
  back.frustumCulled = false;
  back.renderOrder = -10;
  scene.add(back);
  const g = group(scene, [at[0], at[1], 0], [0, 0, 0], size);
  scene.updateMatrixWorld(true);
  build(g);
  const light = (color, power, from, shadow) => {
    const l = new THREE.SpotLight(color, power, 0, 0.5, 0.8, 0);
    l.position.set(at[0] + from[0], at[1] + from[1], from[2]);
    l.target.position.set(at[0], at[1], 0);
    if (shadow) {
      l.castShadow = true;
      l.shadow.mapSize.set(4096, 4096);
      l.shadow.radius = 7;
      l.shadow.bias = -0.0003;
      l.shadow.normalBias = 0.02;
      l.shadow.camera.near = 2;
      l.shadow.camera.far = 24;
    }
    scene.add(l, l.target);
  };
  light(key, 1.7, [-3, 7, 8], true);
  light(left, 2.6, [-7, 3, -4]);
  light(right, 2.2, [7, 1.5, -3.5]);
  renderer.setPixelRatio(1);
  renderer.setSize(w * k, h * k, false);
  const target = new THREE.WebGLRenderTarget(w * k, h * k, {
      type: THREE.HalfFloatType,
      samples: 8,
    }),
    composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(
    new UnrealBloomPass(new THREE.Vector2(w * k, h * k), 0.2, 0.5, 1.05),
  );
  composer.addPass(new OutputPass());
  composer.render();
  const url = renderer.domElement.toDataURL('image/jpeg', 0.95);
  composer.dispose();
  target.dispose();
  return url;
}

/** A game's name as a cast, gilded logo. Lines: [text, size, arc]. */
export function logo(
  lines,
  font,
  [top, bottom],
  [hi, lo] = ['#fff3c4', '#b8690f'],
  deep = '#1a0a06',
  halo = '#000',
) {
  const K = 6,
    W = 215 * K,
    H = 120 * K,
    e = document.createElement('canvas');
  e.width = W;
  e.height = H;
  const c = e.getContext('2d');
  c.lineJoin = 'round';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  let y = 0;
  const rows = lines.map(([text, size, arc = 0]) => {
    y += size * 0.9;
    c.font = `${size * K}px "${font}"`;
    const widths = [...text].map(
        (_, i) => c.measureText(text.slice(0, i + 1)).width,
      ),
      all = widths.at(-1);
    return {
      size,
      y,
      glyphs: [...text].map((ch, i) => {
        const x =
            (i ? widths[i - 1] : 0) +
            (widths[i] - (i ? widths[i - 1] : 0)) / 2 -
            all / 2,
          u = x / (all / 2);
        return {
          ch,
          x: W / 2 + x,
          dy: u * u * arc * K,
          turn: u * arc * 0.012,
          grow: 1 + (arc ? 0.12 * u * u * Math.sign(arc) : 0),
        };
      }),
    };
  });
  const off = (H / K - y) / 2 - 2,
    each = (f, dy = 0) =>
      rows.forEach((r) => {
        r.glyphs.forEach((g) => {
          c.save();
          c.translate(g.x, (r.y + off) * K + g.dy + dy);
          c.rotate(g.turn);
          c.scale(1, g.grow);
          c.font = `${r.size * K}px "${font}"`;
          f(g.ch, r);
          c.restore();
        });
      });
  c.save();
  c.shadowColor = halo;
  c.shadowBlur = 13 * K;
  c.strokeStyle = deep;
  c.lineWidth = 7 * K;
  each((t) => c.strokeText(t, 0, 0), 2 * K);
  c.restore();
  for (let d = 4.5 * K; d >= 0; d -= 1.5) {
    c.strokeStyle = deep;
    c.lineWidth = 6.4 * K;
    each((t) => c.strokeText(t, 0, 0), d);
  }
  const grad = (r, a, b, m) => {
    const g = c.createLinearGradient(
      0,
      -r.size * K * 0.78,
      0,
      r.size * K * 0.08,
    );
    g.addColorStop(0, a);
    if (m) {
      g.addColorStop(0.48, m);
      g.addColorStop(0.52, b);
    }
    g.addColorStop(1, b);
    return g;
  };
  each((t, r) => {
    c.strokeStyle = grad(r, hi, lo);
    c.lineWidth = 4 * K;
    c.strokeText(t, 0, 0);
  });
  each((t) => {
    c.strokeStyle = deep;
    c.lineWidth = 1.5 * K;
    c.strokeText(t, 0, 0);
  });
  each((t, r) => {
    c.fillStyle = grad(r, top, bottom);
    c.fillText(t, 0, 0);
  });
  c.globalCompositeOperation = 'source-atop';
  const shine = document.createElement('canvas');
  shine.width = W;
  shine.height = H;
  const s = shine.getContext('2d');
  s.textAlign = 'center';
  rows.forEach((r) =>
    r.glyphs.forEach((g) => {
      s.save();
      s.translate(g.x, (r.y + off) * K + g.dy);
      s.rotate(g.turn);
      s.scale(1, g.grow);
      s.font = `${r.size * K}px "${font}"`;
      s.beginPath();
      s.rect(-r.size * K, -r.size * K, r.size * 2 * K, r.size * K * 0.62);
      s.clip();
      s.fillStyle = 'rgba(255,255,255,.42)';
      s.fillText(g.ch, 0, 0);
      s.restore();
    }),
  );
  c.drawImage(shine, 0, 0);
  return e.toDataURL();
}
