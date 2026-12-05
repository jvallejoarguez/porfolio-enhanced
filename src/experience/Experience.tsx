import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import Boot from './Boot';
import Hud from './Hud';
import { canAnimate, emit, experience, motionOK, on } from './store';

// The scene is the largest download on the page, so it starts as soon as
// this module runs in a browser that can draw it, not once React has mounted.
const sceneModule =
  typeof window !== 'undefined' && typeof WebGL2RenderingContext !== 'undefined'
    ? import('./Scene')
    : null;
// A failed download is reported by the boundary when the scene is rendered.
sceneModule?.catch(() => {});
const Scene = lazy(() => sceneModule ?? import('./Scene'));

function sceneFailed() {
  experience.boot.scene = true;
  emit('boot');
}

class SceneBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    sceneFailed();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Everything that sits around the page content: the WebGL scene behind it,
 * smooth scrolling under it, and the loading screen and debug panel over
 * it. It stays mounted across routes.
 */
export default function Experience() {
  const [webgl, setWebgl] = useState(false);
  // The page does not wait for the scene: it fades in when its first frame
  // has been drawn.
  const [drawn, setDrawn] = useState(false);

  useEffect(() => on('boot', () => setDrawn(experience.boot.scene)), []);

  useEffect(() => {
    if (!canAnimate()) return;
    gsap.registerPlugin(ScrollTrigger);
    experience.reduced = !motionOK();

    if (typeof WebGL2RenderingContext === 'undefined') sceneFailed();
    else setWebgl(true);

    function move(event: PointerEvent) {
      experience.pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      experience.pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
      experience.pointer.active = true;
    }
    function leave() {
      experience.pointer.active = false;
    }
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', leave, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);

    // Lenis drives the scroll, GSAP's ticker drives Lenis, and ScrollTrigger
    // reads the same value in the same frame.
    let lenis: Lenis | null = null;
    let raf: ((time: number) => void) | null = null;
    if (motionOK()) {
      lenis = new Lenis({ autoRaf: false, lerp: 0.11 });
      experience.lenis = lenis;
      lenis.on('scroll', (instance: Lenis) => {
        experience.velocity = instance.velocity;
        ScrollTrigger.update();
      });
      raf = (time) => lenis?.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
    }

    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', leave);
      document.documentElement.removeEventListener('pointerleave', leave);
      if (raf) gsap.ticker.remove(raf);
      lenis?.destroy();
      experience.lenis = null;
    };
  }, []);

  return (
    <>
      <div className={drawn ? 'scene scene--on' : 'scene'} aria-hidden="true">
        {webgl && (
          <SceneBoundary>
            <Suspense fallback={null}>
              <Scene />
            </Suspense>
          </SceneBoundary>
        )}
      </div>
      <Boot />
      <Hud />
    </>
  );
}
