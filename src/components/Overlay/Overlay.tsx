import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { canAnimate, experience } from '../../experience/store';

/**
 * An invisible link laid exactly over the monitor in the scene, so the
 * project on its screen can be clicked like the screen itself.
 */
export function ScreenLink({ to, label }: { to: string; label: string }) {
  const link = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!canAnimate()) return;
    const tick = () => {
      const el = link.current;
      const a = experience.anchors.screenTopLeft;
      const b = experience.anchors.screenBottomRight;
      if (!el || !a || !b) return;
      const shown =
        experience.home &&
        experience.enter.work > 0.9 &&
        experience.enter.about < 0.1;
      el.style.display = shown ? 'block' : 'none';
      if (!shown) return;
      el.style.left = `${Math.min(a.x, b.x)}px`;
      el.style.top = `${Math.min(a.y, b.y)}px`;
      el.style.width = `${Math.abs(b.x - a.x)}px`;
      el.style.height = `${Math.abs(b.y - a.y)}px`;
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <Link
      className="screen-link"
      ref={link}
      to={to}
      viewTransition
      tabIndex={-1}
      aria-label={label}
    />
  );
}
