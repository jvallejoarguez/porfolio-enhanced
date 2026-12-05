import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Bloom,
  DepthOfField,
  EffectComposer,
  N8AO,
  Noise,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { type DepthOfFieldEffect, ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { buildStudio, LID_OPEN, LID_SHUT } from './computer';
import { studioEnvironment } from './kit';
import { projects } from '../content/projects';
import { createScreens } from './screens';
import {
  CASE_CHAPTER,
  emit,
  experience,
  paletteFromVar,
  targetChapter,
} from './store';

type Vec3 = [number, number, number];

/**
 * One stop on the camera's path. On a wide screen it stands at `at` and
 * looks at `look`, which is off to the left of the subject so the hardware
 * sits to the right of the text. A tall screen is framed like a vertical
 * video: the camera looks straight at `subject` from the direction `from`
 * (or the wide angle when there is none), as close as it can be with `span`
 * still fitting across the width.
 */
type Pose = { at: Vec3; look: Vec3; subject: Vec3; span: number; from?: Vec3 };

// Interfaces has two stops: the laptop the code is typed on, then the
// display it runs on. The rest have one each.
const poses: Pose[] = [
  {
    at: [-1.7, 1.75, 15.2],
    look: [-2.25, 1.25, 0],
    subject: [1.1, 1.1, -0.5],
    span: 4.6,
    from: [0.5, 0.45, 0.74],
  }, // hero
  {
    at: [-1.55, 1.33, 5.7],
    look: [-3.65, 0.6, 0.24],
    subject: [-2.82, 0.55, 0.25],
    span: 2.75,
    from: [0.33, 0.47, 0.82],
  }, // interfaces: laptop
  {
    at: [-1.0, 2.05, 6.75],
    look: [-1.3, 1.9, -0.85],
    subject: [0, 1.45, -0.45],
    span: 3.7,
    from: [0, 0.36, 0.93],
  }, // interfaces: display
  {
    at: [0.1, 2.29, 3.21],
    look: [2.44, 0.3, -0.46],
    subject: [3.1, 0.5, 0],
    span: 2.3,
    from: [0.3, 0.36, 0.86],
  }, // backend
  {
    at: [-0.6, 4.4, 11.6],
    look: [-0.2, 0.7, 0.6],
    subject: [0.65, 0.85, 2],
    span: 3.2,
    from: [-0.6, 0.34, 0.72],
  }, // real time
  {
    at: [-1.2, 2.1, 7.2],
    look: [-1.45, 1.92, -0.85],
    subject: [0, 1.45, -0.45],
    span: 3.7,
    from: [0, 0.36, 0.93],
  }, // work
  {
    at: [6.5, 5.0, 12.5],
    look: [0.3, 0.8, 0],
    subject: [0.3, 0.8, 0],
    span: 10,
  }, // about
  {
    at: [1.0, 3.65, 3.75],
    look: [2.35, 0.3, -0.25],
    subject: [3.15, 0.2, 0],
    span: 1.9,
    from: [0, 0.75, 0.63],
  }, // contact
  {
    at: [6.5, 5.2, 13],
    look: [0.5, 0.9, 0],
    subject: [0.5, 0.9, 0],
    span: 10,
  }, // behind a case study
];
// The direction each stop is seen from on a tall screen.
const froms = poses.map((pose) =>
  pose.from
    ? new THREE.Vector3(...pose.from).normalize()
    : new THREE.Vector3(...pose.at)
        .sub(new THREE.Vector3(...pose.look))
        .normalize(),
);
// Where the backend stop falls on the camera's path, counting both stops
// of Interfaces.
const BACKEND_STOP = 3;
const FOV = 30;
const HALF = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
// On a tall screen the picture is the top of a taller frame, which puts
// the subject a little above the middle and leaves the foot of the screen
// to the text.
const TALL = 1.3;
const TALL_FOV = THREE.MathUtils.radToDeg(Math.atan(HALF * TALL)) * 2;
const ABOUT = 5;
const CONTACT = 6;

const MARK_GLOW = new THREE.Color('#fff1dc');
const BACKDROP = '#0b0b0d';

const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);
const smooth = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const damp = (a: number, b: number, lambda: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-lambda * dt));

// The light each screen throws on the table in front of it, by chapter:
// [colour, strength]. A null colour means the colour of the project shown.
const SPILL: [string | null, number][] = [
  ['#6d83ff', 1.5], // desktop
  ['#8f7dff', 1.7], // the page being built
  ['#4cc2b0', 0.4], // request log
  ['#9aa0c0', 0.6], // room state
  [null, 2.1], // a project
  ['#9db0d8', 1.3], // the devlog
  ['#000000', 0], // asleep
  [null, 1.5], // behind a case study
];
const WHITE = new THREE.Color('#ffffff');

/** The lens blur, shared with the scene so it can keep the subject sharp. */
const lens: { blur: DepthOfFieldEffect | null } = { blur: null };

function Workstation() {
  const scene = useThree((three) => three.scene);
  const gl = useThree((three) => three.gl);
  const camera = useThree((three) => three.camera);
  const studio = useMemo(buildStudio, []);
  const screens = useMemo(createScreens, []);
  const key = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.AmbientLight>(null);
  const spill = useRef<THREE.PointLight>(null);
  const lap = useRef<THREE.PointLight>(null);
  const state = useRef({
    chapter: targetChapter(),
    pan: experience.home ? 0 : 1,
    time: 0,
    asleep: 0,
    intro: 0,
    cast: Number.NaN,
    frames: 0,
    width: 0,
    height: 0,
    shut: experience.home ? 0 : 1,
    phones: studio.phones.map(() => 0),
  });
  const at = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(...poses[0].look), []);
  const goal = useMemo(() => new THREE.Vector3(), []);
  const point = useMemo(() => new THREE.Vector3(), []);
  const subject = useMemo(() => new THREE.Vector3(), []);
  const hue = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const light = (
      screen: typeof studio.display,
      map: THREE.Texture | undefined,
    ) => {
      screen.material.map = map ?? null;
      screen.material.color.set('#fff');
      screen.material.needsUpdate = true;
    };
    light(studio.display, screens.display);
    light(studio.laptop, screens.laptop);
    studio.phones.forEach((phone, i) => light(phone.screen, screens.phones[i]));
    experience.stats.points = studio.parts;
    // The projection is set by hand each time the size changes (see below).
    camera.manual = true;
    // Shadows are redrawn only while something that casts one is moving.
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;

    const environment = studioEnvironment(gl);
    scene.environment = environment.texture;
    scene.environmentIntensity = 1;
    scene.background = new THREE.Color(BACKDROP);

    return () => {
      scene.environment = null;
      environment.dispose();
      screens.dispose();
      studio.dispose();
    };
  }, [studio, screens, scene, gl, camera]);

  useFrame(({ size }, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = state.current;
    const { enter, local, home, reduced, pointer } = experience;
    s.time += dt;
    s.chapter = damp(s.chapter, targetChapter(), reduced ? 30 : 4.5, dt);
    experience.stats.shape = s.chapter;
    const c = s.chapter;

    // Camera: halfway through Interfaces it pans from the laptop to the
    // display, which adds one stop to the path between chapters 1 and 2.
    const pan = home ? smooth(0.48, 0.66, local.interfaces) : 1;
    s.pan = damp(s.pan, pan, reduced ? 30 : 4.5, dt);
    const path = c + s.pan * clamp01(c);
    const index = Math.min(Math.floor(path), poses.length - 2);
    const t = smooth(0, 1, path - index);
    const from = poses[index];
    const to = poses[index + 1];
    at.set(
      THREE.MathUtils.lerp(from.at[0], to.at[0], t),
      THREE.MathUtils.lerp(from.at[1], to.at[1], t),
      THREE.MathUtils.lerp(from.at[2], to.at[2], t),
    );
    goal.set(
      THREE.MathUtils.lerp(from.look[0], to.look[0], t),
      THREE.MathUtils.lerp(from.look[1], to.look[1], t),
      THREE.MathUtils.lerp(from.look[2], to.look[2], t),
    );
    const tall = size.width < size.height;
    if (s.width !== size.width || s.height !== size.height) {
      s.width = size.width;
      s.height = size.height;
      const lens = camera as THREE.PerspectiveCamera;
      if (tall) {
        lens.fov = TALL_FOV;
        lens.setViewOffset(
          size.width,
          size.height * TALL,
          0,
          size.height * (TALL - 1) * 0.94,
          size.width,
          size.height,
        );
      } else {
        lens.fov = FOV;
        lens.clearViewOffset();
        lens.aspect = size.width / size.height;
      }
      lens.updateProjectionMatrix();
    }
    subject.set(
      THREE.MathUtils.lerp(from.subject[0], to.subject[0], t),
      THREE.MathUtils.lerp(from.subject[1], to.subject[1], t),
      THREE.MathUtils.lerp(from.subject[2], to.subject[2], t),
    );
    if (tall) {
      const span = THREE.MathUtils.lerp(from.span, to.span, t);
      const distance = span / (2 * HALF * (size.width / size.height));
      at.copy(froms[index])
        .lerp(froms[index + 1], t)
        .normalize()
        .multiplyScalar(distance);
      goal.copy(subject);
      at.add(goal);
    }
    // Through the backend chapter the camera closes in on the studio box.
    at.lerp(
      goal,
      0.12 * local.backend * clamp01(1 - Math.abs(path - BACKEND_STOP)),
    );
    // On arrival the camera starts a little further back and moves in.
    s.intro = reduced
      ? 1
      : damp(s.intro, experience.boot.done ? 1 : 0, 1.5, dt);
    const settle = 1 - smooth(0, 1, s.intro);
    at.z += settle * 3.2;
    at.y += settle * 0.5;
    // The camera is never quite still: it leans with the pointer and drifts
    // a little on its own.
    const calm = reduced ? 0 : 1;
    const reach = at.distanceTo(goal) * 0.012;
    at.x += (pointer.x * 0.3 + Math.sin(s.time * 0.23) * reach) * calm;
    at.y +=
      (pointer.y * 0.16 + Math.sin(s.time * 0.31 + 1) * reach * 0.5) * calm;
    const ease = 1 - Math.exp(-(reduced ? 30 : 6) * dt);
    camera.position.lerp(at, ease);
    look.lerp(goal, ease);
    camera.lookAt(look);
    // Keep the subject sharp and let what is nearer or further soften.
    if (lens.blur) {
      const distance = camera.position.distanceTo(subject);
      lens.blur.cocMaterial.worldFocusDistance = distance;
      lens.blur.cocMaterial.worldFocusRange = distance * 0.62;
    }

    // The phones rise one after another in the real-time chapter.
    let out = 0;
    studio.phones.forEach((phone, i) => {
      const wanted = home
        ? smooth(0.04 + i * 0.09, 0.26 + i * 0.09, local.realtime) *
          (1 - smooth(0, 0.6, enter.work))
        : 0;
      const shown = (s.phones[i] = damp(s.phones[i], wanted, 6, dt));
      phone.group.visible = shown > 0.01;
      phone.group.scale.setScalar(Math.max(shown, 0.001));
      phone.group.position.y = (shown - 1) * 0.5;
      out = Math.max(out, shown);
    });
    // Only the laptop's lid and the phones cast shadows that change.
    const cast = s.shut * 100 + s.phones.reduce((sum, shown) => sum + shown, 0);
    s.frames += 1;
    if (s.frames < 30 || Math.abs(cast - s.cast) > 1e-4 || cast !== cast) {
      gl.shadowMap.needsUpdate = true;
      s.cast = cast;
    }
    studio.links.uniforms.uTime.value = reduced ? 0.9 : s.time;
    studio.links.uniforms.uStrength.value = out;
    studio.wires.visible = out > 0.01;

    // For the contact chapter everything goes to sleep: the screens go
    // dark, the laptop shuts, the room dims, and only the mark stays lit.
    const asleep = home ? smooth(CONTACT - 0.65, CONTACT, c) : 0;
    s.asleep = damp(s.asleep, asleep, 3, dt);
    const awake = 1 - s.asleep;
    // The laptop is open while it is being used and shut after that.
    // It also opens as the page arrives.
    const shut = home
      ? Math.max(
          smooth(0.15, 0.9, enter.backend),
          1 - smooth(0.15, 0.8, s.intro),
        )
      : 1;
    s.shut = damp(s.shut, shut, 4, dt);
    studio.lid.rotation.x = THREE.MathUtils.lerp(LID_OPEN, LID_SHUT, s.shut);
    const breath = 0.5 + 0.5 * Math.sin(s.time * 1.3);
    studio.mark.emissive
      .copy(MARK_GLOW)
      .multiplyScalar(s.asleep * (2.6 + breath * 1.8));
    // The status light flickers with each request the log prints.
    const busy = Math.exp(-((s.time * 3) % 1) * 4);
    studio.led.color.setScalar(0.25 + 0.75 * awake * (0.55 + 0.45 * busy));
    const wake = smooth(0.3, 1, s.intro);
    const lit = awake * wake;
    const lapLit =
      (1 - smooth(0.2, 0.9, s.pan * clamp01(c))) *
      (1 - smooth(0.5, 0.95, s.shut));
    studio.display.material.color.setScalar(lit);
    studio.sheen.opacity = awake;
    studio.laptop.material.color.setScalar(lapLit);

    // Each screen lights the table in front of it with what it is showing.
    const mode = home ? Math.min(Math.round(c), CONTACT) : CASE_CHAPTER;
    const [color, strength] = SPILL[mode];
    if (color) hue.set(color);
    else {
      hue
        .set(paletteFromVar(projects[experience.project].color))
        .lerp(WHITE, 0.45);
    }
    if (spill.current) {
      spill.current.color.lerp(hue, 1 - Math.exp(-5 * dt));
      spill.current.intensity = damp(
        spill.current.intensity,
        strength * lit,
        5,
        dt,
      );
    }
    if (lap.current) lap.current.intensity = (mode === 0 ? 1.1 : 0.5) * lapLit;
    if (key.current) key.current.intensity = 2.6 * (0.18 + 0.82 * awake);
    if (rim.current) rim.current.intensity = 0.9 * (0.5 + 0.5 * awake);
    if (fill.current) fill.current.intensity = 0.18 * (0.4 + 0.6 * awake);
    scene.environmentIntensity = 0.3 + 0.7 * awake;

    screens.update({
      mode,
      typing: clamp01(local.interfaces / 0.46),
      project: experience.project,
      time: s.time,
      phones: out > 0.01,
      calm: reduced,
    });

    // Tell the page where the display is on screen, so it can be clicked.
    for (const name in studio.anchors) {
      studio.anchors[name].getWorldPosition(point).project(camera);
      const entry = (experience.anchors[name] ??= {
        x: 0,
        y: 0,
        visible: false,
      });
      entry.x = (point.x * 0.5 + 0.5) * size.width;
      entry.y = (-point.y * 0.5 + 0.5) * size.height;
      entry.visible = point.z < 1;
    }
  });

  return (
    <>
      <ambientLight ref={fill} intensity={0.18} />
      <directionalLight
        ref={key}
        position={[-7, 11, 9]}
        intensity={2.6}
        color="#fff3e4"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
        shadow-radius={5}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={1}
        shadow-camera-far={42}
      />
      <directionalLight
        ref={rim}
        // From behind and to the left, where no camera stop sees it mirrored
        // in a flat top.
        position={[-9, 5, -8]}
        intensity={0.9}
        color="#dfe8ff"
      />
      <pointLight
        ref={spill}
        position={[0, 1.35, 0.55]}
        intensity={0}
        distance={6}
        decay={1.8}
      />
      <pointLight
        ref={lap}
        position={[-2.55, 0.7, 0.75]}
        intensity={0}
        distance={3.5}
        decay={1.8}
        color="#8ea0ff"
      />
      <primitive object={studio.root} />
    </>
  );
}

/**
 * Measures the frame rate and, when the device can't keep up, first lowers
 * the resolution step by step and then asks for the costly effects to go.
 */
function Monitor({
  maxDpr,
  onStruggle,
}: {
  maxDpr: number;
  onStruggle: () => void;
}) {
  const gl = useThree((three) => three.gl);
  const setDpr = useThree((three) => three.setDpr);
  const track = useRef({
    frames: 0,
    time: 0,
    dpr: maxDpr,
    lean: false,
    slow: 0,
    veiled: false,
    first: true,
  });

  useEffect(() => {
    gl.info.autoReset = false;
    experience.stats.renderer = gl.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL';
  }, [gl]);

  useFrame((_, delta) => {
    const t = track.current;
    const { stats } = experience;
    stats.calls = gl.info.render.calls;
    gl.info.reset();

    if (t.first) {
      t.first = false;
      experience.boot.scene = true;
      emit('boot');
      return;
    }

    // Behind the About section and the case studies the scene is all but
    // covered, so it is drawn at the lowest resolution there.
    const veiled =
      !experience.home || Math.abs(experience.stats.shape - ABOUT) < 0.45;
    if (veiled !== t.veiled) {
      t.veiled = veiled;
      setDpr(veiled ? Math.min(t.dpr, 1) : t.dpr);
    }

    // A long gap means the tab was in the background, not that the GPU is slow.
    if (delta > 0.25) {
      t.frames = 0;
      t.time = 0;
      return;
    }

    t.frames += 1;
    t.time += delta;
    if (t.time < 1) return;

    stats.fps = Math.round(t.frames / t.time);
    stats.frame = (t.time / t.frames) * 1000;
    stats.dpr = veiled ? Math.min(t.dpr, 1) : t.dpr;
    // Two slow seconds in a row, with the scene in full view, count.
    t.slow = stats.fps < 55 && !veiled ? t.slow + 1 : 0;
    if (t.slow >= 2) {
      t.slow = 0;
      if (t.dpr > 1) {
        t.dpr = Math.max(1, t.dpr - 0.25);
        setDpr(t.dpr);
      } else if (!t.lean) {
        t.lean = true;
        onStruggle();
      }
    }
    t.frames = 0;
    t.time = 0;
  });

  return null;
}

export default function Scene() {
  const tier = useMemo(() => {
    const low =
      window.matchMedia('(pointer: coarse)').matches ||
      window.innerWidth < 820 ||
      (navigator.hardwareConcurrency ?? 8) <= 4;
    return low ? 'low' : 'high';
  }, []);
  const maxDpr = Math.min(window.devicePixelRatio, tier === 'low' ? 1.5 : 2);
  // Ambient shading, lens blur and multisampling are the first things to go
  // on a device that is still slow at the lowest resolution, such as a
  // laptop in low-power mode.
  const [lean, setLean] = useState(false);
  const rich = tier === 'high' && !lean;

  useEffect(() => {
    experience.stats.tier = tier;
    experience.stats.dpr = maxDpr;
  }, [tier, maxDpr]);

  return (
    <Canvas
      flat
      shadows={tier === 'high'}
      dpr={maxDpr}
      camera={{ fov: FOV, position: poses[0].at, near: 0.1, far: 120 }}
      gl={{
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      }}
    >
      <Workstation />
      <EffectComposer
        // On a dense screen two samples are enough to keep edges clean.
        multisampling={rich ? (maxDpr > 1.5 ? 2 : 4) : 0}
        enableNormalPass={false}
      >
        {rich ? (
          <N8AO
            aoRadius={0.55}
            distanceFalloff={0.7}
            intensity={2.4}
            quality="medium"
            halfRes
            depthAwareUpsampling
          />
        ) : null}
        {rich ? (
          <DepthOfField
            ref={(effect) => {
              lens.blur = effect;
            }}
            worldFocusDistance={12}
            worldFocusRange={8}
            bokehScale={2.6}
            resolutionScale={0.35}
          />
        ) : null}
        <Bloom
          mipmapBlur
          intensity={0.3}
          luminanceThreshold={1.5}
          luminanceSmoothing={0.3}
          radius={0.75}
        />
        {/* Just enough grain to keep the dark gradients from banding. */}
        <Noise opacity={0.016} />
        <Vignette offset={0.3} darkness={0.55} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
      <Monitor maxDpr={maxDpr} onStruggle={() => setLean(true)} />
    </Canvas>
  );
}
