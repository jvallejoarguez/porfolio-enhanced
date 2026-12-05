import * as THREE from 'three';
import { projects } from '../content/projects';
import { videos, videoThumbnail } from '../content/videos';
import { palette } from './store';

// What the screens in the scene show. Each is a 2D canvas used as a texture
// and repainted only when what it shows has changed.

export interface ScreenState {
  /** Which chapter of the page is on screen, as a whole number. */
  mode: number;
  /** How far the session on the laptop has got, 0 to 1. */
  typing: number;
  /** Index of the project the display is showing. */
  project: number;
  time: number;
  /** Whether the phones are out. */
  phones: boolean;
  /** Whether motion is to be kept to a minimum. */
  calm: boolean;
}

const SANS =
  '-apple-system, BlinkMacSystemFont, "Inter Variable", "Segoe UI", Roboto, sans-serif';
const MONO = '"JetBrains Mono Variable", ui-monospace, Menlo, monospace';
const W = 1280;
const H = 800;
const BAR = 52;

// The phones show frames from a real round of El Impostor, captured from
// four players' phones: one sheet per player, one frame per phase.
export const PHONE_W = 420;
export const PHONE_H = 961;
const FRAME_H = 921;
const INSET = PHONE_H - FRAME_H;
const PHASES = ['roleReveal', 'playing', 'voting', 'results'];
const ALL_PHASES = [
  'lobby',
  'countdown',
  'roleReveal',
  'playing',
  'roundReview',
  'voting',
  'results',
];
/** Seconds each phase stays on the phones before the server moves on. */
export const PHASE_SECONDS = 3;
const players = ['Ana', 'Luis', 'Marta', 'Javi'];
const IMPOSTOR = 0;
const ROOM = 'ZKMH';

const WHITE = '#f5f5f7';
const DIM = 'rgba(245, 245, 247, 0.5)';
const FAINT = 'rgba(245, 245, 247, 0.22)';
const DEEP = '#0b0b0c';
const INK = '#1d1d1f';

type Token = [text: string, color: string];
const K = '#c2a8ff';
const T = '#7ab8ff';
const S = '#f0c674';
const P = WHITE;
const ADD = '#7ee2a8';
const CUT = '#ff8f8f';
const CLAUDE = '#d97757';

// What happens in the Interfaces chapter: a request is typed to Claude Code
// on the laptop, which reads, writes and tests its way to the answer, and
// the page on the display changes as each step lands.
interface Row {
  kind: 'ask' | 'step' | 'diff' | 'say';
  tokens: Token[];
  /** Extra space above the row, in rows. */
  gap?: number;
  /** For a step: what stands at the end of its line once it is done. */
  note?: string;
}
const session: Row[] = [
  { kind: 'ask', tokens: [['Make the hero feel alive: particles that', P]] },
  { kind: 'ask', tokens: [['drift, and follow the pointer.', P]] },
  {
    kind: 'step',
    tokens: [
      ['Read ', P],
      [' src/hero.ts', DIM],
    ],
  },
  {
    kind: 'step',
    tokens: [
      ['Write', P],
      [' src/field.ts', DIM],
    ],
    note: '+46',
  },
  {
    kind: 'diff',
    tokens: [
      ['+ ', ADD],
      ['const ', K],
      ['flow', T],
      [' = (x, y, t) =>', P],
    ],
  },
  {
    kind: 'diff',
    tokens: [
      ['+   ', ADD],
      ['noise', T],
      ['(x * ', P],
      ['0.002', S],
      [', y * ', P],
      ['0.002', S],
      [', t) * ', P],
      ['TAU', S],
      [';', P],
    ],
  },
  {
    kind: 'step',
    tokens: [
      ['Edit ', P],
      [' src/hero.ts', DIM],
    ],
    note: '+9 −2',
  },
  { kind: 'diff', tokens: [['− draw(context);', CUT]] },
  {
    kind: 'diff',
    tokens: [
      ['+ ', ADD],
      ['particles.forEach((p) => ', P],
      ['follow', T],
      ['(p, pointer));', P],
    ],
  },
  {
    kind: 'step',
    tokens: [
      ['Run  ', P],
      [' npm test', DIM],
    ],
    note: '14 passed',
  },
  {
    kind: 'say',
    gap: 0.7,
    tokens: [['The hero now draws 520 particles along a noise', P]],
  },
  { kind: 'say', tokens: [['field, and they lean toward the pointer.', P]] },
];
/** What each step is called on the card beside the page it changes. */
const STEPS = ['Read hero.ts', 'Write field.ts', 'Edit hero.ts', 'Run tests'];
const MOTES = 520;

const rowLength = (row: Row) =>
  row.tokens.reduce((sum, [text]) => sum + text.length, 0);
// The request is typed by hand; the rest streams in about three times as
// fast, after a pause before each step.
const PAUSE = 10;
const STREAM = 0.35;
/** When each row starts and stops appearing, in characters typed. */
const spans = (() => {
  let at = 0;
  return session.map((row) => {
    if (row.kind === 'step') at += PAUSE;
    const from = at;
    at += rowLength(row) * (row.kind === 'ask' ? 1 : STREAM);
    return [from, at] as const;
  });
})();
const SESSION_LENGTH = spans[spans.length - 1][1] + 4;
const stepRows = session.flatMap((row, i) => (row.kind === 'step' ? [i] : []));
/** The row each step ends on: its last line of changes, or itself. */
const stepEnds = stepRows.map((start) => {
  let end = start;
  while (session[end + 1]?.kind === 'diff') end += 1;
  return end;
});
const ASKED = spans[stepRows[0] - 1][1];

/** How far the session has got once `typed` characters are in. */
function progress(typed: number) {
  const stage = stepEnds.filter((row) => typed >= spans[row][1]).length;
  const asked = typed >= ASKED;
  return {
    /** How many steps are finished. */
    stage,
    /** Whether the request has been sent. */
    asked,
    /** The step being worked on, or -1. */
    active: asked && stage < stepRows.length ? stage : -1,
  };
}

const requests = [
  'GET   /rooms/QK7P             200',
  'WS    /rooms/QK7P/socket      101',
  'POST  /rooms                  201',
  'GET   /health                 200',
  'POST  /rooms/QK7P/vote        200',
  'GET   /lists/shared           200',
  'GET   /cards/today            200',
  'WS    /rooms/M2XD/socket      101',
  'POST  /photos                 201',
  'GET   /calendar/2026-12       200',
];

function canvasTexture(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { context, texture };
}

// How long a screen takes to fade from one picture to the next, and in how
// many steps it is repainted on the way.
const FADE_SECONDS = 0.45;
const FADE_STEPS = 12;

/**
 * Lets a screen fade from what it showed to what it shows next, rather than
 * cut. It keeps a copy of the screen as it was when its subject last changed
 * and lays what is left of that over each repaint.
 */
function fader({ context }: ReturnType<typeof canvasTexture>) {
  const { canvas } = context;
  const before = document.createElement('canvas');
  before.width = canvas.width;
  before.height = canvas.height;
  const copy = before.getContext('2d')!;
  let subject = '';
  let since = -Infinity;
  let step = FADE_STEPS;
  return {
    /** Notes what the screen is about to show; returns how far the fade is. */
    turn(next: string, time: number) {
      if (next !== subject) {
        if (subject) {
          copy.clearRect(0, 0, before.width, before.height);
          copy.drawImage(canvas, 0, 0);
          since = time;
        }
        subject = next;
      }
      step = Math.floor(
        Math.min((time - since) / FADE_SECONDS, 1) * FADE_STEPS,
      );
      return step;
    },
    /** Lays what is left of the old picture over the new one. */
    blend() {
      if (step >= FADE_STEPS) return;
      context.globalAlpha = 1 - step / FADE_STEPS;
      context.drawImage(before, 0, 0);
      context.globalAlpha = 1;
    },
  };
}

const ready = (image: HTMLImageElement | undefined) =>
  Boolean(image && image.complete && image.naturalWidth);

function contain(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  if (!ready(image)) return;
  const ratio = Math.min(
    width / image.naturalWidth,
    height / image.naturalHeight,
  );
  const w = image.naturalWidth * ratio;
  const h = image.naturalHeight * ratio;
  context.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
}

/** Fills the box with the image, keeping its top edge when it is too tall. */
function cover(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
  top = false,
) {
  if (!ready(image)) return;
  const ratio = Math.max(
    width / image.naturalWidth,
    height / image.naturalHeight,
  );
  const w = width / ratio;
  const h = height / ratio;
  context.drawImage(
    image,
    (image.naturalWidth - w) / 2,
    top ? 0 : (image.naturalHeight - h) / 2,
    w,
    h,
    x,
    y,
    width,
    height,
  );
}

function rounded(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

/** Cuts the corners off a finished frame, the way the glass over it does. */
function corners(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  radius: number,
) {
  context.globalCompositeOperation = 'destination-in';
  context.fillStyle = '#000';
  rounded(context, 0, 0, width, height, radius);
  context.fill();
  context.globalCompositeOperation = 'source-over';
}

/** A small burst of eight rays, drawn beside the assistant's name. */
function spark(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
) {
  context.strokeStyle = color;
  context.lineWidth = radius * 0.34;
  context.lineCap = 'round';
  context.beginPath();
  for (let ray = 0; ray < 4; ray++) {
    const angle = (ray * Math.PI) / 4;
    const dx = Math.cos(angle) * radius;
    const dy = Math.sin(angle) * radius;
    context.moveTo(x - dx, y - dy);
    context.lineTo(x + dx, y + dy);
  }
  context.stroke();
  context.lineCap = 'butt';
}

/** A tick, for something that is done. */
function tick(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  context.strokeStyle = color;
  context.lineWidth = size * 0.2;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(x - size * 0.5, y);
  context.lineTo(x - size * 0.12, y + size * 0.36);
  context.lineTo(x + size * 0.52, y - size * 0.4);
  context.stroke();
  context.lineCap = 'butt';
  context.lineJoin = 'miter';
}

const two = (value: number) => String(value).padStart(2, '0');

const tint = (color: string) =>
  palette[(color.match(/--([a-z]+)/)?.[1] as keyof typeof palette) ?? 'blue'];

export function createScreens() {
  const display = canvasTexture(W, H);
  const laptop = canvasTexture(W, H);
  const phones = players.map(() => canvasTexture(PHONE_W, PHONE_H));
  // Pictures are fetched when the story first needs them, not on arrival:
  // small copies of the project pictures (see scripts/scene-images.mjs),
  // one strip of icons for the dock, and the devlog's thumbnail.
  const fetched = new Map<string, HTMLImageElement>();
  const picture = (src: string, remote = false) => {
    let image = fetched.get(src);
    if (!image) {
      image = new Image();
      if (remote) {
        image.crossOrigin = 'anonymous';
        image.referrerPolicy = 'no-referrer';
      }
      image.src = src;
      fetched.set(src, image);
    }
    return image;
  };
  const shot = (index: number) =>
    picture(`/img/scene/${projects[index % projects.length].slug}.webp`);
  const GAME = projects.findIndex((p) => p.slug === 'writ-in-water');
  const film = videos[0];
  let sheets: HTMLImageElement[] | null = null;

  let displayKey = '';
  let laptopKey = '';
  let phoneKey = '';
  let lastShown = '';
  const displayFade = fader(display);
  const laptopFade = fader(laptop);

  /** The strip along the top of a window: three dots and what is open. */
  const bar = (c: CanvasRenderingContext2D, title: string, light = false) => {
    c.fillStyle = light ? '#e8e8ed' : '#1e1e20';
    c.fillRect(0, 0, W, BAR);
    c.fillStyle = light ? 'rgba(0, 0, 0, 0.16)' : 'rgba(255, 255, 255, 0.18)';
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(32 + i * 24, BAR / 2, 6.5, 0, Math.PI * 2);
      c.fill();
    }
    c.font = `500 19px ${SANS}`;
    const width = Math.max(c.measureText(title).width + 56, 320);
    c.fillStyle = light ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.07)';
    rounded(c, (W - width) / 2, 10, width, BAR - 20, 9);
    c.fill();
    c.fillStyle = light ? 'rgba(0, 0, 0, 0.6)' : DIM;
    c.textAlign = 'center';
    c.fillText(title, W / 2, BAR / 2 + 7);
    c.textAlign = 'left';
  };

  /** The desktop picture: three soft lights drifting over black. */
  function wallpaper(c: CanvasRenderingContext2D, time: number) {
    c.fillStyle = '#020203';
    c.fillRect(0, 0, W, H);
    const lights: [number, number, number, string][] = [
      [0.22, 1.02, 780, 'rgba(52, 104, 255, 0.85)'],
      [0.8, 1.08, 720, 'rgba(150, 96, 255, 0.72)'],
      [0.52, 1.3, 660, 'rgba(255, 138, 96, 0.7)'],
    ];
    c.globalCompositeOperation = 'lighter';
    lights.forEach(([x, y, radius, color], i) => {
      const cx = (x + Math.sin(time * 0.21 + i * 2.1) * 0.09) * W;
      const cy = (y + Math.cos(time * 0.17 + i * 1.3) * 0.07) * H;
      const light = c.createRadialGradient(cx, cy, 0, cx, cy, radius);
      light.addColorStop(0, color);
      light.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = light;
      c.fillRect(0, 0, W, H);
    });
    c.globalCompositeOperation = 'source-over';
  }

  /** The desktop at rest: the hour, the date, and the projects in a dock. */
  function desktop(c: CanvasRenderingContext2D, time: number, dock: boolean) {
    wallpaper(c, time);
    const now = new Date();
    c.textAlign = 'center';
    c.fillStyle = 'rgba(245, 245, 247, 0.72)';
    c.font = `500 ${dock ? 30 : 36}px ${SANS}`;
    c.fillText(
      now.toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }),
      W / 2,
      H * 0.24,
    );
    c.fillStyle = WHITE;
    c.font = `600 ${dock ? 170 : 210}px ${SANS}`;
    c.fillText(
      `${two(now.getHours())}:${two(now.getMinutes())}`,
      W / 2,
      H * (dock ? 0.46 : 0.52),
    );
    c.textAlign = 'left';
    if (!dock) return;

    const size = 78;
    const gap = 20;
    const icons = picture('/img/scene/dock.webp');
    const count = Math.min(projects.length, 7);
    const width = count * size + (count - 1) * gap + 44;
    const x = (W - width) / 2;
    const y = H - size - 62;
    c.fillStyle = 'rgba(255, 255, 255, 0.14)';
    rounded(c, x, y, width, size + 36, 30);
    c.fill();
    c.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    c.lineWidth = 1.5;
    c.stroke();
    for (let i = 0; i < count; i++) {
      const ix = x + 22 + i * (size + gap);
      c.save();
      rounded(c, ix, y + 18, size, size, 19);
      c.clip();
      c.fillStyle = tint(projects[i].color);
      c.fillRect(ix, y + 18, size, size);
      if (ready(icons)) {
        const side = icons.naturalHeight;
        c.drawImage(icons, i * side, 0, side, side, ix, y + 18, size, size);
      }
      c.restore();
    }
  }

  /** The three dots at the left of a window's title bar. */
  const lights = (c: CanvasRenderingContext2D) => {
    c.fillStyle = 'rgba(255, 255, 255, 0.18)';
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(32 + i * 24, BAR / 2, 6.5, 0, Math.PI * 2);
      c.fill();
    }
  };

  /**
   * The session on the laptop: the request as far as it has been typed,
   * then each step Claude takes, its changes, and what it says at the end.
   */
  function terminal(c: CanvasRenderingContext2D, typed: number, time: number) {
    const LEFT = 56;
    const LEAD = 48;
    const FOOT = 46;
    const { stage, asked, active } = progress(typed);
    const pulse = Math.floor(time * 2.5) % 2 === 0;
    c.fillStyle = DEEP;
    c.fillRect(0, 0, W, H);

    c.fillStyle = '#1e1e20';
    c.fillRect(0, 0, W, BAR);
    lights(c);
    c.font = `600 19px ${SANS}`;
    const name = 'Claude Code';
    const nameWidth = c.measureText(name).width;
    spark(c, W / 2 - nameWidth / 2 - 14, BAR / 2, 8, CLAUDE);
    c.fillStyle = WHITE;
    c.fillText(name, W / 2 - nameWidth / 2 + 6, BAR / 2 + 7);
    c.font = `500 17px ${SANS}`;
    c.fillStyle = FAINT;
    c.textAlign = 'right';
    c.fillText('~/portfolio', W - 28, BAR / 2 + 6);
    c.textAlign = 'left';

    // The box the request is typed into.
    c.strokeStyle = asked
      ? 'rgba(255, 255, 255, 0.12)'
      : 'rgba(255, 255, 255, 0.3)';
    c.lineWidth = 2;
    rounded(c, 36, BAR + 26, W - 72, 126, 16);
    c.stroke();
    c.font = `500 28px ${MONO}`;
    c.fillStyle = DIM;
    c.fillText('>', LEFT, BAR + 76);

    let y = BAR + 76 - LEAD;
    let step = -1;
    session.forEach((row, index) => {
      const [from, to] = spans[index];
      if (row.kind === 'step') step += 1;
      y = index === stepRows[0] ? BAR + 208 : y + LEAD * (1 + (row.gap ?? 0));
      if (row.kind !== 'ask' && typed < from) return;
      const length = rowLength(row);
      const writing = typed >= from && typed < to;
      let shown = Math.floor(
        Math.min(Math.max((typed - from) / (to - from), 0), 1) * length,
      );
      let x =
        row.kind === 'say' ? LEFT : row.kind === 'diff' ? LEFT + 64 : LEFT + 34;
      if (row.kind === 'diff') {
        c.fillStyle =
          row.tokens[0][1] === CUT
            ? 'rgba(255, 143, 143, 0.08)'
            : 'rgba(126, 226, 168, 0.08)';
        c.fillRect(x - 14, y - 33, W - LEFT - x + 14, LEAD - 2);
      }
      if (row.kind === 'step') {
        const done = stage > step;
        c.globalAlpha = done || pulse ? 1 : 0.35;
        c.fillStyle = done ? ADD : CLAUDE;
        c.beginPath();
        c.arc(LEFT + 9, y - 9, 7, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
        if (done && row.note) {
          c.font = `500 24px ${MONO}`;
          c.textAlign = 'right';
          c.fillStyle = step === stepRows.length - 1 ? ADD : DIM;
          c.fillText(row.note, W - LEFT, y);
          c.textAlign = 'left';
          c.font = `500 28px ${MONO}`;
        }
      }
      for (const [text, color] of row.tokens) {
        if (shown <= 0) break;
        const part = text.slice(0, shown);
        c.fillStyle = color;
        c.fillText(part, x, y);
        x += c.measureText(part).width;
        shown -= part.length;
      }
      // The caret: a thin one for typing by hand, a block while it streams.
      if (row.kind === 'ask') {
        const here = writing || (index === 0 && typed <= from);
        if (here && pulse) {
          c.fillStyle = WHITE;
          c.fillRect(x + 2, y - 27, 3, 35);
        }
      } else if (writing) {
        c.fillStyle = CLAUDE;
        c.fillRect(x + 3, y - 25, 15, 31);
      }
    });

    // What it is doing, along the bottom.
    c.fillStyle = '#131314';
    c.fillRect(0, H - FOOT, W, FOOT);
    c.font = `500 18px ${SANS}`;
    if (active >= 0) {
      c.globalAlpha = pulse ? 1 : 0.5;
      spark(c, LEFT - 22, H - FOOT / 2, 7, CLAUDE);
      c.globalAlpha = 1;
      c.fillStyle = DIM;
      c.fillText(`${STEPS[active]}…`, LEFT - 4, H - 16);
    } else if (asked) {
      tick(c, LEFT - 22, H - FOOT / 2, 14, ADD);
      c.fillStyle = DIM;
      c.fillText('Done', LEFT - 4, H - 16);
    }
    c.fillStyle = FAINT;
    c.textAlign = 'right';
    c.fillText('main', W - 28, H - 16);
    c.textAlign = 'left';
  }

  // The picture the session makes: particles carried along a slowly turning
  // field. They live on a canvas of their own, half the size of the page,
  // so that each repaint adds to the trails they leave.
  const FIELD_W = W / 2;
  const FIELD_H = (H - BAR) / 2;
  const TINTS = ['#f5f5f7', '#a597ff', '#6aa9ff', '#a597ff', '#ff9d7a'];
  const field = document.createElement('canvas');
  field.width = FIELD_W;
  field.height = FIELD_H;
  const trails = field.getContext('2d')!;
  const motes = Array.from({ length: MOTES }, () => ({
    x: Math.random() * FIELD_W,
    y: Math.random() * FIELD_H,
  }));
  let turns = 0;
  /** Where the pointer on the page is, as fractions of its width and height. */
  const pointer = (time: number): [number, number] => [
    0.66 + 0.2 * Math.sin(time * 0.5),
    0.5 + 0.27 * Math.sin(time * 0.83 + 1),
  ];

  /** Moves the particles on by one step, or clears them before they exist. */
  function flow(stage: number, time: number, calm: boolean) {
    if (stage < 2) {
      turns = 0;
      return;
    }
    // With motion reduced, the field is drawn once and left as it is.
    let steps = calm ? (turns ? 0 : 240) : 1;
    if (!turns) {
      trails.globalCompositeOperation = 'source-over';
      trails.fillStyle = '#050507';
      trails.fillRect(0, 0, FIELD_W, FIELD_H);
    }
    for (; steps > 0; steps--) {
      const t = time + turns / 24;
      const [px, py] = pointer(t);
      trails.globalCompositeOperation = 'source-over';
      trails.fillStyle = 'rgba(5, 5, 7, 0.075)';
      trails.fillRect(0, 0, FIELD_W, FIELD_H);
      trails.globalCompositeOperation = 'lighter';
      trails.lineWidth = 1.25;
      const live = calm ? MOTES : Math.min(MOTES, (turns + 1) * 7);
      for (let tint = 0; tint < TINTS.length; tint++) {
        trails.strokeStyle = stage >= 3 ? TINTS[tint] : TINTS[0];
        trails.globalAlpha = stage >= 3 ? 0.8 : 0.45;
        trails.beginPath();
        for (let i = tint; i < live; i += TINTS.length) {
          const mote = motes[i];
          const { x, y } = mote;
          const angle =
            (Math.sin(x * 0.012 + t * 0.19) +
              Math.cos(y * 0.015 - t * 0.23) +
              Math.sin((x + y) * 0.007 + t * 0.13)) *
            1.3;
          let vx = Math.cos(angle) * 1.5;
          let vy = Math.sin(angle) * 1.5;
          if (stage >= 3) {
            // Near the pointer they turn round it and close in.
            const dx = px * FIELD_W - x;
            const dy = py * FIELD_H - y;
            const distance = Math.hypot(dx, dy) || 1;
            const pull = Math.max(1 - distance / 170, 0);
            vx += ((dx * 0.9 - dy * 1.7) / distance) * pull;
            vy += ((dy * 0.9 + dx * 1.7) / distance) * pull;
          }
          mote.x += vx;
          mote.y += vy;
          const lost =
            mote.x < 0 ||
            mote.x > FIELD_W ||
            mote.y < 0 ||
            mote.y > FIELD_H ||
            Math.random() < 0.004;
          if (lost) {
            mote.x = Math.random() * FIELD_W;
            mote.y = Math.random() * FIELD_H;
          } else {
            trails.moveTo(x, y);
            trails.lineTo(mote.x, mote.y);
          }
        }
        trails.stroke();
      }
      trails.globalAlpha = 1;
      turns += 1;
    }
  }

  /**
   * The page the session is changing, in a browser: a plain title at first,
   * then the particles once the file that draws them is written, in colour
   * and following the pointer once the page uses them. A card in the corner
   * lists the steps as they are finished.
   */
  function preview(
    c: CanvasRenderingContext2D,
    typed: number,
    time: number,
    calm: boolean,
  ) {
    const { stage, asked, active } = progress(typed);
    const pulse = Math.floor(time * 2.5) % 2 === 0;
    bar(c, 'localhost:5173');
    c.fillStyle = '#050507';
    c.fillRect(0, BAR, W, H - BAR);
    flow(stage, time, calm);
    if (stage >= 2) {
      c.drawImage(field, 0, BAR, W, H - BAR);
      // Keep the words clear of the trails.
      const shade = c.createLinearGradient(0, 0, W * 0.6, 0);
      shade.addColorStop(0, 'rgba(5, 5, 7, 0.62)');
      shade.addColorStop(1, 'rgba(5, 5, 7, 0)');
      c.fillStyle = shade;
      c.fillRect(0, BAR, W * 0.6, H - BAR);
    }

    const middle = BAR + (H - BAR) * 0.45;
    c.fillStyle = WHITE;
    c.font = `600 78px ${SANS}`;
    c.fillText('Javier Vallejo', 84, middle);
    c.fillStyle = DIM;
    c.font = `500 29px ${SANS}`;
    c.fillText('Software Engineer', 88, middle + 56);

    if (stage >= 3) {
      // The pointer the particles follow.
      const [px, py] = pointer(time + turns / 24);
      c.save();
      c.translate(px * W, BAR + py * (H - BAR));
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, 30);
      c.lineTo(8, 23);
      c.lineTo(14, 36);
      c.lineTo(19, 34);
      c.lineTo(13, 21);
      c.lineTo(23, 21);
      c.closePath();
      c.fillStyle = '#fff';
      c.strokeStyle = 'rgba(0, 0, 0, 0.7)';
      c.lineWidth = 2.5;
      c.stroke();
      c.fill();
      c.restore();
    }

    if (!asked) return;
    // The card: each step, ticked off as it is finished.
    const ROW = 42;
    const width = 440;
    const height = 74 + STEPS.length * ROW + 14;
    const x = W - 56 - width;
    const y = H - 48 - height;
    c.save();
    c.shadowColor = 'rgba(0, 0, 0, 0.5)';
    c.shadowBlur = 40;
    c.shadowOffsetY = 16;
    c.fillStyle = 'rgba(22, 22, 24, 0.86)';
    rounded(c, x, y, width, height, 24);
    c.fill();
    c.restore();
    c.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    c.lineWidth = 1.5;
    rounded(c, x, y, width, height, 24);
    c.stroke();
    spark(c, x + 36, y + 39, 10, CLAUDE);
    c.fillStyle = WHITE;
    c.font = `600 23px ${SANS}`;
    c.fillText('Claude Code', x + 58, y + 47);
    c.textAlign = 'right';
    c.font = `500 20px ${SANS}`;
    c.fillStyle = active >= 0 ? DIM : ADD;
    c.fillText(active >= 0 ? 'Working' : 'Done', x + width - 28, y + 46);
    c.textAlign = 'left';
    STEPS.forEach((label, index) => {
      const cy = y + 74 + index * ROW + ROW / 2;
      const done = stage > index;
      if (done) tick(c, x + 36, cy - 2, 17, ADD);
      else {
        c.beginPath();
        c.arc(x + 36, cy - 2, 6, 0, Math.PI * 2);
        if (index === active) {
          c.globalAlpha = pulse ? 1 : 0.4;
          c.fillStyle = CLAUDE;
          c.fill();
          c.globalAlpha = 1;
        } else {
          c.strokeStyle = FAINT;
          c.lineWidth = 2;
          c.stroke();
        }
      }
      c.fillStyle = done || index === active ? WHITE : DIM;
      c.font = `500 22px ${SANS}`;
      c.fillText(label, x + 62, cy + 6);
      const note = session[stepRows[index]].note;
      if (done && note) {
        c.textAlign = 'right';
        c.fillStyle = DIM;
        c.font = `500 19px ${MONO}`;
        c.fillText(note, x + width - 28, cy + 5);
        c.textAlign = 'left';
      }
    });
  }

  function requestLog(c: CanvasRenderingContext2D, time: number) {
    bar(c, 'api.log');
    c.fillStyle = DEEP;
    c.fillRect(0, BAR, W, H - BAR);
    const offset = Math.floor(time * 3);
    c.font = `500 27px ${MONO}`;
    for (let row = 0; row < 13; row++) {
      const line = requests[(offset + row) % requests.length];
      const y = 118 + row * 52;
      c.fillStyle = row === 12 ? WHITE : DIM;
      c.fillText(line.slice(0, -3), 56, y);
      c.fillStyle = row === 12 ? palette.teal : 'rgba(76, 194, 176, 0.6)';
      c.fillText(
        line.slice(-3),
        56 + c.measureText(line.slice(0, -3)).width,
        y,
      );
    }
  }

  /**
   * The room as the server holds it: the phase it is in, and who is
   * connected. Only this side knows which player is the impostor.
   */
  function room(c: CanvasRenderingContext2D, phase: number, beat: number) {
    bar(c, `GameRoom · ${ROOM}`);
    c.fillStyle = DEEP;
    c.fillRect(0, BAR, W, H - BAR);
    const current = PHASES[phase];

    c.fillStyle = DIM;
    c.font = `500 20px ${SANS}`;
    c.fillText('phase', 72, 124);
    ALL_PHASES.forEach((name, i) => {
      const y = 180 + i * 62;
      const on = name === current;
      if (on) {
        c.fillStyle = 'rgba(255, 255, 255, 0.07)';
        rounded(c, 56, y - 42, 500, 58, 14);
        c.fill();
        c.fillStyle = palette.teal;
        c.beginPath();
        c.arc(86, y - 12, 7, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = on ? WHITE : FAINT;
      c.font = `${on ? 600 : 500} 34px ${MONO}`;
      c.fillText(name, 112, y);
    });

    c.fillStyle = DIM;
    c.font = `500 20px ${SANS}`;
    c.fillText('players', 680, 124);
    players.forEach((name, i) => {
      const y = 190 + i * 84;
      c.fillStyle = 'rgba(255, 255, 255, 0.055)';
      rounded(c, 664, y - 48, 548, 70, 16);
      c.fill();
      c.fillStyle = palette.teal;
      c.beginPath();
      c.arc(698, y - 13, 7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = WHITE;
      c.font = `500 30px ${SANS}`;
      c.fillText(name, 724, y - 3);
      c.fillStyle = i === IMPOSTOR ? palette.coral : DIM;
      c.font = `500 21px ${MONO}`;
      c.textAlign = 'right';
      c.fillText(i === IMPOSTOR ? 'impostor' : 'has the word', 1188, y - 5);
      c.textAlign = 'left';
    });

    c.fillStyle = DIM;
    c.font = `500 20px ${SANS}`;
    c.fillText('secretWord', 680, 548);
    c.fillStyle = WHITE;
    c.font = `500 34px ${MONO}`;
    c.fillText('"Bossa nova"', 680, 596);
    c.fillStyle = FAINT;
    c.font = `500 21px ${MONO}`;
    c.fillText('sent to 3 of 4 sockets', 680, 634);

    c.fillStyle = beat % 2 ? DIM : WHITE;
    c.font = `500 23px ${MONO}`;
    c.fillText(`→ state to ${players.length} sockets`, 72, H - 78);
    c.fillStyle = FAINT;
    c.fillText('one object holds the game', 72, H - 42);
  }

  /** A project, as large as the screen allows. */
  function showcase(c: CanvasRenderingContext2D, index: number) {
    const project = projects[index];
    const image = shot(index);
    const wide = ready(image) && image.naturalWidth / image.naturalHeight > 1.3;
    c.imageSmoothingEnabled = project.slug !== 'writ-in-water';
    if (wide) {
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, H);
      cover(c, image, 0, 0, W, H, true);
    } else {
      c.fillStyle = tint(project.color);
      c.fillRect(0, 0, W, H);
      c.save();
      c.shadowColor = 'rgba(0, 0, 0, 0.35)';
      c.shadowBlur = 60;
      c.shadowOffsetY = 28;
      contain(c, image, 150, 90, W - 300, H - 180);
      c.restore();
    }
    c.imageSmoothingEnabled = true;
  }

  /** The most watched devlog, paused on its thumbnail. */
  function video(c: CanvasRenderingContext2D) {
    // The thumbnail comes from YouTube; the game's own art stands in until
    // it arrives, or for good if it never does.
    const thumbnail = picture(videoThumbnail(film), true);
    if (ready(thumbnail)) cover(c, thumbnail, 0, 0, W, H);
    else {
      c.imageSmoothingEnabled = false;
      cover(c, shot(GAME), 0, 0, W, H);
      c.imageSmoothingEnabled = true;
    }
    const shade = c.createLinearGradient(0, H - 300, 0, H);
    shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.9)');
    c.fillStyle = shade;
    c.fillRect(0, H - 300, W, 300);
    c.fillStyle = 'rgba(245, 245, 247, 0.92)';
    c.beginPath();
    c.arc(W / 2, H / 2 - 30, 78, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = INK;
    c.beginPath();
    c.moveTo(W / 2 - 22, H / 2 - 68);
    c.lineTo(W / 2 + 42, H / 2 - 30);
    c.lineTo(W / 2 - 22, H / 2 + 8);
    c.fill();
    c.fillStyle = WHITE;
    c.font = `600 38px ${SANS}`;
    c.fillText(film.title, 52, H - 104);
    c.fillStyle = DIM;
    c.font = `500 22px ${SANS}`;
    c.fillText(`YouTube · @jvallejodev · ${film.length}`, 52, H - 62);
    c.fillStyle = 'rgba(255, 255, 255, 0.25)';
    c.fillRect(52, H - 34, W - 104, 5);
    c.fillStyle = WHITE;
    c.fillRect(52, H - 34, (W - 104) * 0.18, 5);
  }

  function asleep(c: CanvasRenderingContext2D) {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
  }

  /** One frame of a player's sheet, below the strip the status bar takes. */
  function frame(
    c: CanvasRenderingContext2D,
    sheet: HTMLImageElement,
    index: number,
  ) {
    const x = index * PHONE_W;
    c.drawImage(sheet, x, 0, PHONE_W, 2, 0, 0, PHONE_W, INSET + 1);
    c.drawImage(sheet, x, 0, PHONE_W, FRAME_H, 0, INSET, PHONE_W, FRAME_H);
  }

  function phone(
    c: CanvasRenderingContext2D,
    index: number,
    phase: number,
    mix: number,
  ) {
    const sheet = sheets?.[index];
    c.fillStyle = '#2d1b83';
    c.fillRect(0, 0, PHONE_W, PHONE_H);
    if (sheet && ready(sheet)) {
      if (mix < 1) frame(c, sheet, (phase + PHASES.length - 1) % PHASES.length);
      c.globalAlpha = mix;
      frame(c, sheet, phase);
      c.globalAlpha = 1;
    }
    const now = new Date();
    c.fillStyle = '#fff';
    c.font = `600 21px ${SANS}`;
    c.fillText(`${two(now.getHours())}:${two(now.getMinutes())}`, 44, 32);
    rounded(c, PHONE_W - 82, 15, 38, 19, 6);
    c.fill();
    corners(c, PHONE_W, PHONE_H, 74);
  }

  function update(state: ScreenState) {
    const { mode, typing, project, time } = state;
    // A chapter ahead of the work, fetch the pictures it will show.
    if (mode === 3 || mode === 4) projects.forEach((_, index) => shot(index));
    // A project waits for its picture: until that arrives the display keeps
    // what it had, so it is never left blank.
    const showing = mode === 4 || mode === 7;
    const wanted = `${mode}|${showing ? project : 0}`;
    if (!(showing && lastShown && !shot(project).complete)) lastShown = wanted;
    const held = lastShown !== wanted;
    const fade = displayFade.turn(lastShown, time);
    let loaded = 0;
    for (const image of fetched.values()) if (image.complete) loaded += 1;
    const typed = typing * SESSION_LENGTH;
    const { stage, asked, active } = progress(typed);
    const minute = Math.floor(Date.now() / 60000);
    // The phase turns as the pulse that carries it reaches the phones.
    const clock = Math.max(time - 0.55, 0);
    const phase = Math.floor(clock / PHASE_SECONDS) % PHASES.length;

    // The game's frames are only fetched once the story is a chapter away.
    if (!sheets && (mode === 2 || mode === 3)) {
      sheets = players.map((_, i) => {
        const image = new Image();
        image.src = `/img/impostor/player-${i}.webp`;
        return image;
      });
    }

    // The display.
    const beat =
      mode <= 0
        ? Math.floor(time * 8)
        : mode === 1
          ? // The particles move all the time; before them, only the card's
            // marker does.
            `${stage}${active}${asked}${Math.floor(time * (stage >= 2 && !state.calm ? 24 : 2.5))}`
          : mode === 2
            ? Math.floor(time * 3)
            : mode === 3
              ? Math.floor(time * 2)
              : 0;
    let key = `${lastShown}|${beat}|${loaded}|${fade}|${minute}`;
    if (!held && key !== displayKey) {
      displayKey = key;
      const c = display.context;
      c.clearRect(0, 0, W, H);
      if (mode <= 0) desktop(c, time, true);
      else if (mode === 1) preview(c, typed, time, state.calm);
      else if (mode === 2) requestLog(c, time);
      else if (mode === 3) room(c, phase, Math.floor(time * 2));
      else if (mode === 5) video(c);
      else if (mode === 6) asleep(c);
      else showcase(c, project);
      displayFade.blend();
      corners(c, W, H, 20);
      display.texture.needsUpdate = true;
    }

    // The laptop: the desktop at first, then the session for the rest.
    const face = mode <= 0 ? 0 : mode === 6 ? 6 : 1;
    const blink = mode === 1 ? Math.floor(time * 2.5) : 0;
    const drift = face === 0 ? `${Math.floor(time * 5)}|${minute}` : '';
    const turn = laptopFade.turn(`${face}`, time);
    key = `${face}|${mode === 1 ? Math.floor(typed) : -1}|${blink}|${drift}|${turn}`;
    if (key !== laptopKey) {
      laptopKey = key;
      const c = laptop.context;
      c.clearRect(0, 0, W, H);
      if (face === 0) desktop(c, time, false);
      else if (face === 6) asleep(c);
      else
        terminal(c, mode === 1 ? typed : SESSION_LENGTH, mode === 1 ? time : 0);
      laptopFade.blend();
      corners(c, W, H, 20);
      laptop.texture.needsUpdate = true;
    }

    if (state.phones) {
      const since = clock - Math.floor(clock / PHASE_SECONDS) * PHASE_SECONDS;
      const mix = Math.min(since / 0.35, 1);
      const got = sheets?.filter((image) => image.complete).length ?? 0;
      const nextKey = `${phase}|${Math.floor(mix * 3)}|${got}|${minute}`;
      if (nextKey !== phoneKey) {
        phoneKey = nextKey;
        phones.forEach((screen, index) => {
          phone(screen.context, index, phase, mix);
          screen.texture.needsUpdate = true;
        });
      }
    }
  }

  function dispose() {
    display.texture.dispose();
    laptop.texture.dispose();
    phones.forEach((screen) => screen.texture.dispose());
  }

  return {
    display: display.texture,
    laptop: laptop.texture,
    phones: phones.map((screen) => screen.texture),
    update,
    dispose,
  };
}
