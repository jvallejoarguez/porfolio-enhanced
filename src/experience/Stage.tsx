import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import type { Desk } from './desk';

const able =
  typeof window !== 'undefined' &&
  typeof WebGL2RenderingContext !== 'undefined';
// The desk is the largest download, so it starts before React has mounted.
const download = able ? import('./desk') : null;
download?.catch(() => {});
let running: Promise<Desk> | null = null;

/** The 3D desk behind every page. It stays up from one page to the next. */
export default function Stage() {
  const host = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    if (!download) return;
    let gone = false;
    running ??= download.then((desk) => desk.start());
    running.then(
      (desk) => {
        if (gone) return;
        host.current?.prepend(desk.canvas);
        desk.read();
      },
      // Without it the page is still all there, in plain text on black.
      () => {},
    );
    return () => {
      gone = true;
    };
  }, [pathname]);

  return (
    <div className="stage" ref={host} aria-hidden="true">
      <div className="shade" />
      <div className="shade shade--right" />
    </div>
  );
}
