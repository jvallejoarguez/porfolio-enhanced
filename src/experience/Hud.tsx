import { useEffect, useRef, useState } from 'react';
import { experience, on, toggleHud } from './store';

/** A read-out of what the renderer is doing, opened from the footer. */
export default function Hud() {
  const [open, setOpen] = useState(false);
  const body = useRef<HTMLDListElement>(null);

  useEffect(() => on('hud', () => setOpen(experience.hud)), []);

  useEffect(() => {
    if (!open) return;

    function paint() {
      const list = body.current;
      if (!list) return;
      const { stats, velocity } = experience;
      const rows: [string, string][] = [
        ['renderer', stats.renderer],
        ['fps', String(stats.fps)],
        ['frame', `${stats.frame.toFixed(1)} ms`],
        ['draw calls', String(stats.calls)],
        ['parts', stats.points.toLocaleString('en')],
        ['pixel ratio', stats.dpr.toFixed(2)],
        ['tier', stats.tier],
        ['chapter', stats.shape.toFixed(2)],
        ['scroll', `${velocity.toFixed(1)} px/f`],
      ];
      list.replaceChildren(
        ...rows.flatMap(([term, value]) => {
          const dt = document.createElement('dt');
          dt.textContent = term;
          const dd = document.createElement('dd');
          dd.textContent = value;
          return [dt, dd];
        }),
      );
    }

    paint();
    const timer = window.setInterval(paint, 250);
    return () => window.clearInterval(timer);
  }, [open]);

  if (!open) return null;

  return (
    <aside className="hud" aria-label="Renderer statistics">
      <header>
        <span>debug</span>
        <button type="button" onClick={() => toggleHud(false)}>
          close
        </button>
      </header>
      <dl ref={body} />
    </aside>
  );
}
