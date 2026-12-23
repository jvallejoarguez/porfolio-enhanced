import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import Lenis from 'lenis';
import { site } from '../content/site';
import { pace, slab, soften, studioEnvironment } from './kit';
import { build, FONT, items, sign, sinkable } from './objects';
import { MARK_PATH, restOf, stage } from './store';

const { smoothstep: smooth, lerp, clamp, damp } = THREE.MathUtils;

/** What the camera looks at, from where, and how much of the desk it takes in. */
const FIELDS = ['x', 'y', 'z', 'yaw', 'pitch', 'need', 'dx', 'dy'] as const;
type View = Record<(typeof FIELDS)[number], number>;
/** A section of the page that the camera stops at, from scroll position `from` to `to`. */
interface Stop {
  section: HTMLElement;
  key: string;
  side: number;
  view: View;
  from: number;
  to: number;
}

// How wide, how tall and how high up each object is, and the angle it is seen from.
const FRAMES: Record<
  string,
  [w: number, h: number, up: number, pitch: number]
> = {
  'db-games-grid': [4.9, 4.4, 1.75, 0.09],
  'writ-in-water': [3.7, 2.9, 0.95, 0.16],
  'el-impostor': [4.5, 3.1, 1.0, 0.11],
  nosotros: [3.6, 3.2, 0.92, 0.24],
  'morrow-lab': [3.9, 3.3, 0.98, 0.17],
  lineup: [3.0, 2.8, 0.92, 0.1],
  'icloud-passwords-plus': [2.9, 2.8, 0.85, 0.15],
  about: [3.9, 3.2, 1.02, 0.1],
};
// Upright screens get their own arrangement: three short rows instead of one long one.
const UPRIGHT: Record<string, [x: number, z: number, yaw: number]> = {
  'morrow-lab': [-2.5, -1.9, 0.16],
  'db-games-grid': [0.85, -2.3, 0],
  keys: [0.85, 0, 0],
  about: [-2.35, 0.2, 0.1],
  'el-impostor': [1.75, 0.1, -0.05],
  'writ-in-water': [-2.2, 2.4, 0.12],
  lineup: [0.15, 2.1, 0],
  nosotros: [1.8, 2.3, -0.1],
  'icloud-passwords-plus': [3.2, 2.5, -0.2],
};
/** The keyboard comes and goes with the monitor. */
const owner = (key: string) => (key === 'keys' ? 'db-games-grid' : key);

export interface Desk {
  canvas: HTMLCanvasElement;
  /** Reads the page again. Call it whenever a new one has rendered. */
  read: () => void;
}

/** Builds the desk and starts drawing it. It follows whichever page is up. */
export async function start(): Promise<Desk> {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  await Promise.all([
    document.fonts.load(`600 100px ${FONT}`),
    document.fonts.load('400 16px "Archivo Variable"'),
  ]);

  // ── The room ───────────────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#08080a');
  scene.environment = studioEnvironment(renderer).texture;
  const FOV = 25;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 80);
  const spot = new THREE.SpotLight('#fff3e4', 0, 0, 0.6, 1, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.radius = 6;
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.02;
  Object.assign(spot.shadow.camera, { near: 1, far: 24 });
  scene.add(spot, spot.target);

  // The wall takes a pool of light behind whatever is being shown.
  const pool = {
    uC: { value: new THREE.Vector2(0, 2) },
    uP: { value: 0 },
    uR: { value: 5 },
  };
  const WALL = -4.4;
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 30),
    new THREE.ShaderMaterial({
      uniforms: pool,
      vertexShader:
        'varying vec2 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec2 uC; uniform float uP, uR; varying vec2 vP;
    float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 d = (vP - uC) * vec2(1.0, 1.3); float l = uP * exp(-dot(d, d) / (uR * uR));
      float u = abs(fract(vP.x / 0.46) * 2.0 - 1.0), e = fwidth(vP.x / 0.46) * 2.0 + 0.02; float rib = 0.12 + 0.88 * (1.0 - smoothstep(0.86 - e, 0.86 + e, u)) - 0.16 * smoothstep(0.3, 0.86, u);
      l *= smoothstep(-1.6, 1.2, vP.y);
      vec3 c = vec3(0.0026, 0.0026, 0.0031) + vec3(0.066, 0.064, 0.062) * l * rib;
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (grain(gl_FragCoord.xy) - 0.5) / 160.0;
    }`,
    }),
  );
  wall.position.set(0, 6, WALL);
  scene.add(wall);

  const NAME =
    (lines: string[]) =>
    (c: CanvasRenderingContext2D, W: number, H: number) => {
      c.font = `600 200px ${FONT}`;
      c.letterSpacing = '-6px';
      const size =
        (200 * W * 0.78) /
        Math.max(...lines.map((l) => c.measureText(l).width));
      c.font = `600 ${size}px ${FONT}`;
      c.letterSpacing = `${size * -0.03}px`;
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      lines.forEach((l, i) =>
        c.fillText(
          l,
          W / 2,
          H / 2 + size * (0.36 + (i - (lines.length - 1) / 2) * 1.02),
        ),
      );
    };
  const nameWide = sign(scene, 17, 17 / 3.2, 3.2, NAME([site.name]));
  const nameTall = sign(scene, 7.4, 7.4 / 1.3, 1.3, NAME(site.name.split(' ')));
  nameWide.position.set(0, 4.95, WALL + 0.05);
  nameTall.position.set(0, 5.3, WALL + 0.05);
  const mark = sign(scene, 4.6, 4.6, 1, (c, W) => {
    c.save();
    c.translate(W * 0.26, W * 0.26);
    c.scale((W * 0.48) / 96, (W * 0.48) / 96);
    c.fill(new Path2D(MARK_PATH));
    c.restore();
  });
  mark.position.set(5.1, 4.6, WALL + 0.05);

  build(scene);
  sinkable();

  // ── The desk: black, satin, and it mirrors what stands on it ───────────
  const DESK = { w: 19.4, d: 6.6, h: 0.2, z: -0.1 };
  const mirror = new Reflector(new THREE.PlaneGeometry(DESK.w, DESK.d), {
    textureWidth: 1024,
    textureHeight: 640,
    multisample: 0,
    clipBias: 0.001,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.updateMatrixWorld();
  const seen = mirror.getRenderTarget().texture;
  seen.generateMipmaps = true;
  seen.minFilter = THREE.LinearMipmapLinearFilter;
  const deskU = {
    tSeen: { value: seen },
    uTm: { value: new THREE.Matrix4() },
    uMirror: { value: 1 },
  };
  const satin = soften(
    new THREE.MeshStandardMaterial({
      color: '#0d0d0f',
      roughness: 0.5,
      metalness: 0.1,
      envMapIntensity: 0.35,
    }),
  );
  const softened = satin.onBeforeCompile;
  satin.onBeforeCompile = (s, r) => {
    softened.call(satin, s, r);
    Object.assign(s.uniforms, deskU);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform mat4 uTm; varying vec4 vTm; varying float vUp;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvTm = uTm * modelMatrix * vec4(position, 1.0); vUp = normal.y;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D tSeen; uniform float uMirror; varying vec4 vTm; varying float vUp;',
      )
      .replace(
        '#include <opaque_fragment>',
        `
    if (uMirror > 0.0 && vUp > 0.9) {
      vec2 at = vTm.xy / vTm.w; vec3 sum = vec3(0.0);
      for (int i = 0; i < 10; i++) { float a = float(i) * 2.4, r = sqrt((float(i) + 0.5) / 10.0); sum += min(textureLod(tSeen, at + vec2(cos(a) * 0.006, sin(a) * 0.016) * r, 2.2).rgb, vec3(1.0)); }
      float graze = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.0);
      outgoingLight += sum / 10.0 * (0.06 + 0.4 * graze) * uMirror;
    }
    #include <opaque_fragment>`,
      );
  };
  satin.customProgramCacheKey = () => 'satin';
  const desk = new THREE.Mesh(
    slab(DESK.w, DESK.d, DESK.h, 0.12, { flat: true, bevel: 0.02 }),
    satin,
  );
  desk.position.set(0, -DESK.h / 2, DESK.z);
  desk.receiveShadow = true;
  scene.add(desk);

  // ── The page ───────────────────────────────────────────────────────────
  const at = (key: string) => items.find((i) => i.key === key)!;
  const home = items.map(({ g }) => [g.position.x, g.position.z, g.rotation.y]);
  const lenis = calm ? null : new Lenis({ lerp: 0.14 });
  let stops: Stop[] = [],
    onDesk = true,
    tall = false,
    short = false,
    over = '',
    active = -1;
  let trip: { view: View; near: number[]; far: number; t: number } | null =
    null;

  const viewOf = (section: HTMLElement, key: string, side: number): View => {
    const a = innerWidth / innerHeight,
      frame = FRAMES[key],
      turned = section.dataset.pose === 'turn';
    // The whole desk, for the first and the last thing on it.
    if (!frame)
      return tall
        ? {
            x: 0,
            y: 2.5,
            z: -0.6,
            yaw: key === 'home' ? 0 : 0.08,
            pitch: 0.46,
            need: Math.max(12.6, 8.4 / a),
            dx: 0,
            dy: key === 'home' ? 0 : 0.02,
          }
        : {
            x: 0,
            y: 2.7,
            z: -0.6,
            yaw: key === 'home' ? 0 : 0.16,
            pitch: key === 'home' ? 0.12 : 0.15,
            need: Math.max(8.8, 19.2 / a),
            dx: 0,
            dy: 0,
          };
    const [w, h, up, pitch] = frame,
      { position: p, rotation } = at(key).g;
    const view = {
      x: p.x,
      y: up,
      z: p.z,
      yaw: side * -0.12 + rotation.y * 0.5 + (turned ? side * 0.5 : 0),
      pitch: pitch + (turned ? 0.12 : 0),
    };
    if (tall) {
      // The object gets the room that its own words leave above them.
      const words = section.querySelector<HTMLElement>('.text')!,
        room = clamp((words.offsetTop - 14) / innerHeight, 0.2, 0.7);
      return {
        ...view,
        need: Math.max((h * 0.84) / room, w / a),
        dx: 0,
        dy: 0.5 - room / 2,
      };
    }
    // How much of the width it has, and how far to its side it moves.
    const [part, shift] = section.dataset.pose
      ? [0.5, 0.235]
      : short && key === 'about'
        ? [0.46, 0.26]
        : [0.6, 0.18];
    return {
      ...view,
      need: Math.max(h, w / (a * part)),
      dx: side * shift,
      dy: 0.02,
    };
  };
  const measure = () => {
    stops = [...document.querySelectorAll<HTMLElement>('[data-stop]')].map(
      (section) => {
        const key = section.dataset.stop!,
          side = !FRAMES[key]
            ? 0
            : section.classList.contains('right')
              ? 1
              : -1;
        const { top, height } = section.getBoundingClientRect(),
          y = top + scrollY,
          edge = Math.min(height, innerHeight * 1.2) * 0.34;
        return {
          section,
          key,
          side,
          view: viewOf(section, key, side),
          from: y + edge,
          to: y + height - edge,
        };
      },
    );
    onDesk = !document.querySelector('[data-pose]');
  };
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    mirror
      .getRenderTarget()
      .setSize(Math.round(innerWidth * 0.75), Math.round(innerHeight * 0.75));
    tall = innerWidth < innerHeight;
    short = !tall && innerHeight < 560;
    items.forEach(({ key, g }, i) => {
      const [x, z, yaw] = tall ? UPRIGHT[key] : home[i];
      g.position.x = x;
      g.position.z = z;
      g.rotation.y = yaw;
    });
    nameWide.visible = !tall;
    nameTall.visible = tall;
    mark.position.x = tall ? 1.1 : 5.1;
    mark.position.y = tall ? 4.2 : 4.6;
    measure();
  }
  /** Where a scroll position falls among the stops: whole at each one, in between on the way to the next. */
  const placeOf = (y: number) => {
    const last = stops.length - 1;
    let i = 0;
    while (i < last && y > stops[i].to) i += 1;
    if (i === 0 || y >= stops[i].from) return i;
    return i - 1 + smooth(y, stops[i - 1].to, stops[i].from);
  };
  addEventListener('resize', resize);
  document.addEventListener('load', measure, true); // A picture that arrives can move what is under it.
  resize();

  // ── Pointer ────────────────────────────────────────────────────────────
  const pointer = { x: 0, y: 0 },
    ray = new THREE.Raycaster(),
    sphere = new THREE.Sphere(),
    hit = new THREE.Vector3(),
    mid = new THREE.Vector3();
  /** The key of the object under the pointer, if a click on it would do something. */
  const pick = (e: MouseEvent) => {
    const target = e.target as Element,
      here = stops[active];
    if (!here || !onDesk || target.closest('a, nav')) return '';
    ray.setFromCamera(
      new THREE.Vector2(
        (e.clientX / innerWidth) * 2 - 1,
        1 - (e.clientY / innerHeight) * 2,
      ),
      camera,
    );
    let best = '',
      close = Infinity;
    for (const it of items) {
      const key = owner(it.key);
      if (here.side && (key !== here.key || key === 'about')) continue;
      sphere.set(
        mid.copy(it.g.position).setY(it.h * 0.5),
        Math.max(it.h * 0.55, it.r * 0.62),
      );
      const far =
        ray.ray.intersectSphere(sphere, hit)?.distanceTo(camera.position) ??
        Infinity;
      if (far < close) {
        close = far;
        best = key;
      }
    }
    return best;
  };
  addEventListener(
    'pointermove',
    (e) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = (e.clientY / innerHeight) * 2 - 1;
      const link = (e.target as Element).closest<HTMLElement>('nav [data-to]');
      over = e.pointerType === 'touch' ? '' : (link?.dataset.to ?? pick(e));
      document.body.style.cursor = over && !link ? 'pointer' : '';
    },
    { passive: true },
  );
  addEventListener('click', (e) => {
    const key = pick(e);
    if (!key) return;
    // From across the desk it goes to the object; up close it opens its page.
    if (stops[active].side) stops[active].section.querySelector('a')?.click();
    else stage.travel(restOf(stops.find((s) => s.key === key)!.section));
  });
  addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key],
      next = stops[active + (step ?? 0)];
    if (step && next && onDesk) stage.travel(restOf(next.section));
  });

  // ── Every frame ────────────────────────────────────────────────────────
  const now: View = {
    ...stops[Math.round(placeOf(scrollY + innerHeight / 2))].view,
  };
  const lights = items.map(() => 0),
    risen = items.map(() => 0),
    shown = items.map(() => 0),
    ages = items.map(() => 0);
  const aim = new THREE.Vector3(),
    from = new THREE.Vector3(0, 9, 4),
    aimNow = new THREE.Vector3(0, 0, -0.5),
    fromNow = from.clone(),
    inverse = mirror.matrixWorld.clone().invert();
  const adapt = pace(renderer, resize, () => {
    deskU.uMirror.value = 0;
  });
  let time = 0,
    prev = performance.now(),
    born = 0,
    power = 0,
    wash = 0,
    nameOn = 0,
    markOn = 0;

  // A click goes straight there: the page jumps, and the camera crosses in one move.
  if (lenis)
    stage.travel = (y) => {
      measure();
      const { view } = stops[Math.round(placeOf(y + innerHeight / 2))];
      trip = {
        view: { ...now },
        near: [...shown],
        far: Math.min(6, Math.hypot(view.x - now.x, view.z - now.z) * 0.5),
        t: 0,
      };
      lenis.resize();
      lenis.scrollTo(y, { immediate: true, force: true });
    };

  function frame(ms: number) {
    requestAnimationFrame(frame);
    const raw = (ms - prev) / 1000,
      dt = Math.min(raw, 0.05);
    prev = ms;
    lenis?.raf(ms);
    adapt(raw);
    born += dt;
    if (!calm) time += dt;
    const go = (v: number, to: number, speed: number) =>
      calm ? to : damp(v, to, speed, dt);

    const p = placeOf(scrollY + innerHeight / 2),
      last = stops.length - 1;
    const k = Math.min(Math.floor(p), last),
      f = p - k,
      a = stops[k],
      b = stops[Math.min(k + 1, last)],
      near = Math.round(p),
      here = stops[near];
    if (near !== active) {
      active = near;
      over = '';
      const nav = document.querySelector('nav')!;
      if (onDesk)
        nav
          .querySelectorAll<HTMLElement>('[data-to]')
          .forEach((link) =>
            link.dataset.to === here.key
              ? link.setAttribute('aria-current', 'true')
              : link.removeAttribute('aria-current'),
          );
      const current = nav.querySelector<HTMLElement>('[aria-current]');
      if (current && nav.scrollWidth > nav.clientWidth)
        nav.scrollTo({
          left: current.offsetLeft - innerWidth / 2 + current.offsetWidth / 2,
          behavior: calm ? 'auto' : 'smooth',
        });
    }
    /** How much of the page's attention an object, or the wall, has. */
    const weight = (key: string) =>
      (a.key === key ? 1 - f : 0) + (b !== a && b.key === key ? f : 0);
    if (trip && (trip.t += dt / 0.85) >= 1) trip = null;
    const fly = trip
      ? trip.t < 0.5
        ? 4 * trip.t ** 3
        : 1 - (2 - 2 * trip.t) ** 3 / 2
      : 1;
    const lift =
      a.side && b.side && a.key !== b.key ? Math.sin(f * Math.PI) * 2.4 : 0;
    for (const n of FIELDS) {
      const to = lerp(a.view[n], b.view[n], f) + (n === 'need' ? lift : 0);
      now[n] = trip
        ? lerp(trip.view[n], to, fly) +
          (n === 'need' ? Math.sin(fly * Math.PI) * trip.far : 0)
        : go(now[n], to, 10);
    }
    const d = now.need / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)),
      yaw = now.yaw + (calm ? 0 : pointer.x * 0.07),
      pitch = Math.max(0.03, now.pitch + (calm ? 0 : pointer.y * 0.03));
    camera.position.set(
      now.x + Math.sin(yaw) * Math.cos(pitch) * d,
      now.y + Math.sin(pitch) * d,
      now.z + Math.cos(yaw) * Math.cos(pitch) * d,
    );
    camera.lookAt(now.x, now.y, now.z);
    camera.aspect = innerWidth / innerHeight;
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      now.dx * innerWidth,
      now.dy * innerHeight,
      innerWidth,
      innerHeight,
    );
    camera.updateMatrixWorld();

    // Light goes to one thing at a time; the rest of the desk waits in the dark.
    const lead = here.side ? at(here.key) : FRAMES[over] ? at(over) : null;
    if (lead) {
      aim.copy(lead.g.position).setY(lead.h * 0.45);
      from.set(aim.x + 2.6 * (here.side || -1), 5.4, aim.z + 4.6);
    } else {
      aim.set(0, 0, 0);
      from.set(0, 10.5, 5.5);
    }
    for (const c of ['x', 'y', 'z'] as const) {
      aimNow[c] = go(aimNow[c], aim[c], 6);
      fromNow[c] = go(fromNow[c], from[c], 6);
    }
    spot.position.copy(fromNow);
    spot.target.position.copy(aimNow);
    spot.angle = go(spot.angle, lead ? 0.42 : 0.78, 6);
    power = go(power, born < 0.5 ? 0 : lead ? 3 : 2.1, 5);
    spot.intensity = power;
    scene.environmentIntensity = go(
      scene.environmentIntensity,
      born < 0.5 ? 0.05 : lead ? 0.95 : 1,
      5,
    );
    wash = go(wash, lead ? 0.8 : 0.42, 5);
    pool.uP.value = wash;
    pool.uC.value.set(aimNow.x, lead ? 1.5 : 3.6);
    pool.uR.value = go(pool.uR.value, lead ? 3.6 : 7.5, 5);
    nameOn = go(
      nameOn,
      born > 0.25
        ? clamp(1 - (1 - weight('home')) * 2.2, 0, 1) * (lead ? 0.35 : 1)
        : 0,
      5,
    );
    markOn = go(markOn, clamp((weight('contact') - 0.5) * 2, 0, 1), 5);
    for (const m of [nameWide, nameTall]) m.material.color.setScalar(nameOn);
    mark.material.color.setScalar(markOn);

    items.forEach((it, n) => {
      const own = owner(it.key),
        mine = own === here.key,
        c = (shown[n] = lerp(
          trip ? trip.near[n] : 0,
          smooth(weight(own), 0, 1),
          fly,
        ));
      ages[n] = c > 0.97 ? ages[n] + (calm ? 0 : dt) : 0;
      const want =
        born < 0.7 + n * 0.09
          ? 0
          : here.side
            ? mine
              ? 1
              : 0.05
            : FRAMES[over]
              ? own === over
                ? 1
                : 0.16
              : 0.72;
      lights[n] = go(lights[n], want, 6);
      // Only what is being shown stays up; the rest sinks into the desk.
      risen[n] = go(
        risen[n],
        born > 0.5 + n * 0.1 &&
          (mine || (!here.side && !(tall && it.key === 'keys')))
          ? 1
          : 0,
        6,
      );
      it.g.position.y = (it.h + 0.3) * (risen[n] - 1);
      it.g.visible = risen[n] > 0.004;
      if (it.g.visible) it.update(c, lights[n], time, ages[n]);
    });
    shades[0].classList.toggle('on', here.side < 0);
    shades[1].classList.toggle('on', here.side > 0);
    for (const shade of shades) shade.classList.toggle('wide', !onDesk);
    stops.forEach((s, n) =>
      s.section.classList.toggle('on', Math.abs(p - n) < 0.2 && fly > 0.8),
    );

    // Upright, the reading part of a page covers the desk.
    if (
      tall &&
      here.section.dataset.pose === 'turn' &&
      scrollY + innerHeight / 2 > here.from &&
      scrollY + innerHeight / 2 < here.to
    )
      return;
    if (deskU.uMirror.value > 0) {
      desk.visible = false;
      mirror.onBeforeRender(
        renderer,
        scene,
        camera,
        mirror.geometry,
        mirror.material as THREE.Material,
        null as unknown as THREE.Group,
      );
      desk.visible = true;
      deskU.uTm.value
        .copy(
          (mirror.material as THREE.ShaderMaterial).uniforms.textureMatrix
            .value,
        )
        .multiply(inverse);
    }
    renderer.render(scene, camera);
  }
  const shades = document.querySelectorAll<HTMLElement>('.shade');
  document.documentElement.classList.add('desk');
  requestAnimationFrame(frame);
  return {
    canvas: renderer.domElement,
    read: () => {
      active = -1;
      measure();
    },
  };
}
