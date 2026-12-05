import type Lenis from 'lenis';

export const palette = {
  background: '#0a0a0b',
  text: '#f5f5f7',
  blue: '#6aa9ff',
  mustard: '#f2b84b',
  coral: '#ff7a5c',
  teal: '#4cc2b0',
  pink: '#ff9eb1',
  violet: '#a597ff',
} as const;

/** The JV mark as an SVG path, on a 96-unit square (see design/logo-2026-12). */
export const MARK_PATH =
  'M4.78 59.5A20.5 20.5 0 0 0 44.55 66.49L31.78 33.79V59.5A6.5 6.5 0 0 1 18.78 59.5ZM28.27 16L43.3 16L60.51 60.06L76.34 16L91.22 16L68.22 80L53.27 80Z';

/** Turns a CSS reference such as `var(--blue)` into its hex value. */
export function paletteFromVar(value: string): string {
  const name = value.match(/--([a-z]+)/)?.[1] as
    keyof typeof palette | undefined;
  return (name && palette[name]) || palette.mustard;
}

type Event = 'boot' | 'ready' | 'hud';

const listeners = new Map<Event, Set<() => void>>();

export function on(event: Event, listener: () => void) {
  let set = listeners.get(event);
  if (!set) listeners.set(event, (set = new Set()));
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}

export function emit(event: Event) {
  listeners.get(event)?.forEach((listener) => listener());
}

/** Where a point of the 3D scene falls on the page, for labels pinned to it. */
export interface Anchor {
  x: number;
  y: number;
  visible: boolean;
}

/**
 * State shared between the DOM and the WebGL scene. It is read every frame,
 * so it lives outside React and nothing re-renders when it changes.
 */
export const experience = {
  /** How far each section of the home page has scrolled into view, 0 to 1. */
  enter: {
    interfaces: 0,
    backend: 0,
    realtime: 0,
    work: 0,
    about: 0,
    contact: 0,
  },
  /** How far the scroll is through each pinned section, 0 to 1. */
  local: { interfaces: 0, backend: 0, realtime: 0, work: 0 },
  /** Index of the project the monitor shows. */
  project: 0,
  home: false,
  /** Hex colour of the project whose case study is open. */
  tint: null as string | null,
  /** Pointer in normalised device coordinates. */
  pointer: { x: 0, y: 0, active: false },
  velocity: 0,
  lenis: null as Lenis | null,
  reduced: false,
  hud: false,
  boot: { fonts: false, scene: false, done: false },
  anchors: {} as Record<string, Anchor>,
  stats: {
    renderer: 'none',
    fps: 0,
    frame: 0,
    calls: 0,
    points: 0,
    dpr: 1,
    tier: 'high' as 'high' | 'low',
    shape: 0,
  },
};

/** The camera pose used behind a case study. */
export const CASE_CHAPTER = 7;

/**
 * Which chapter the scene should be showing, as a float: 0 hero,
 * 1 interfaces, 2 backend, 3 real time, 4 work, 5 about, 6 contact.
 */
export function targetChapter() {
  if (!experience.home) return CASE_CHAPTER;
  const { interfaces, backend, realtime, work, about, contact } =
    experience.enter;
  return interfaces + backend + realtime + work + about + contact;
}

export function finishBoot() {
  if (experience.boot.done) return;
  experience.boot.done = true;
  emit('ready');
}

/** Runs once the boot sequence has lifted, or straight away if it already has. */
export function whenReady(callback: () => void) {
  if (experience.boot.done) {
    callback();
    return () => {};
  }
  const off = on('ready', () => {
    off();
    callback();
  });
  return off;
}

export function toggleHud(force?: boolean) {
  experience.hud = force ?? !experience.hud;
  emit('hud');
}

/** True where layout and media queries exist; false in tests and on the server. */
export function canAnimate() {
  return (
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  );
}

export function motionOK() {
  return (
    canAnimate() &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
