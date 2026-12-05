import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { MARK_PATH, experience, finishBoot, on } from './store';

const MIN_MS = 500;
// The page is not held back for a slow scene: past this it shows without it.
const MAX_MS = 1500;

/**
 * The loading screen: the mark and a line that fills as the fonts and the
 * first frame of the scene arrive. It only shows on the first page of a
 * visit; index.html decides that by setting the `booting` class before
 * anything paints.
 */
export default function Boot() {
  const root = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains('booting')) {
      finishBoot();
      setGone(true);
      return;
    }

    const bar = fill.current;
    const started = performance.now();
    let cancelled = false;
    let finished = false;
    let fonts = false;
    let scene = false;

    function progress(to: number, duration: number) {
      gsap.to(bar, {
        scaleX: to,
        duration,
        ease: 'power2.out',
        overwrite: true,
      });
    }

    function finish() {
      if (finished || cancelled) return;
      finished = true;
      progress(1, 0.3);
      gsap.to(root.current, {
        autoAlpha: 0,
        duration: 0.7,
        ease: 'power2.inOut',
        delay: 0.35,
        onStart: finishBoot,
        onComplete: () => {
          html.classList.remove('booting');
          try {
            sessionStorage.setItem('booted', '1');
          } catch {
            // Private mode: the loading screen will simply show again.
          }
          setGone(true);
        },
      });
    }

    function check() {
      if (!fonts || !scene) return;
      const left = MIN_MS - (performance.now() - started);
      window.setTimeout(finish, Math.max(left, 0));
    }

    function sceneReady() {
      if (scene) return;
      scene = true;
      progress(0.9, 0.5);
      check();
    }

    progress(0.3, 0.8);

    document.fonts.ready.then(() => {
      if (cancelled) return;
      fonts = true;
      progress(scene ? 0.9 : 0.55, 0.4);
      check();
    });

    const off = on('boot', () => {
      if (experience.boot.scene) sceneReady();
    });
    if (experience.boot.scene) sceneReady();
    const limit = window.setTimeout(finish, MAX_MS);

    return () => {
      cancelled = true;
      gsap.killTweensOf(bar);
      off();
      window.clearTimeout(limit);
    };
  }, []);

  if (gone) return null;

  return (
    <div className="boot" ref={root} aria-hidden="true">
      <svg className="boot__mark" viewBox="0 0 96 96">
        <path d={MARK_PATH} />
      </svg>
      <span className="boot__bar">
        <span className="boot__fill" ref={fill} />
      </span>
    </div>
  );
}
