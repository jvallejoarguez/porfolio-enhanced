import { track } from '@vercel/analytics/react';
import { useRef, type MouseEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { site } from '../../content/site';
import {
  experience,
  motionOK,
  toggleHud,
  whenReady,
} from '../../experience/store';

// The sections every page links to from its top bar.
const sections = [
  { id: 'work', label: 'Work' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
];

export default function Page({
  children,
  bare = false,
}: {
  children: ReactNode;
  /** The home page leaves the mark out of its top bar: the hero shows it. */
  bare?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  // On the home page a link scrolls to its section, every time it is
  // pressed. From anywhere else it goes to the home page first.
  const jump = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = pathname === '/' ? document.getElementById(id) : null;
    if (!target) return;
    event.preventDefault();
    const { lenis } = experience;
    if (lenis) lenis.scrollTo(target, { duration: 1.6 });
    else target.scrollIntoView();
    // The keyboard goes with it, so Tab carries on from the section.
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    track('Jump', { to: id });
  };

  // Entrance animations for whatever the page marked up: `data-split`
  // headings rise word by word, `data-reveal` blocks fade up, `data-scrub`
  // text lights up as it is read, and `data-expand` frames open out. They wait for the boot
  // screen so nothing plays behind it.
  useGSAP(
    (_context, contextSafe) => {
      if (!motionOK() || !contextSafe) return;
      gsap.registerPlugin(ScrollTrigger);

      const start = contextSafe(() => {
        gsap.utils.toArray<HTMLElement>('[data-split]').forEach((heading) => {
          gsap.fromTo(
            heading.querySelectorAll('.w__i'),
            { yPercent: 115, y: 0 },
            {
              yPercent: 0,
              y: 0,
              duration: 1.15,
              ease: 'expo.out',
              stagger: 0.05,
              scrollTrigger: { trigger: heading, start: 'top 92%', once: true },
            },
          );
        });

        ScrollTrigger.batch('[data-reveal]', {
          start: 'top 100%',
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              opacity: 1,
              y: 0,
              duration: 1,
              ease: 'power3.out',
              stagger: 0.09,
            }),
        });

        // Frames marked `data-expand` open out to the full width.
        gsap.utils.toArray<HTMLElement>('[data-expand]').forEach((frame) => {
          gsap.fromTo(
            frame,
            { clipPath: 'inset(5% 6% 5% 6% round 28px)' },
            {
              clipPath: 'inset(0% 0% 0% 0% round 0px)',
              ease: 'none',
              scrollTrigger: {
                trigger: frame,
                start: 'top 95%',
                end: 'top 30%',
                scrub: true,
              },
            },
          );
        });

        gsap.utils.toArray<HTMLElement>('[data-scrub]').forEach((text) => {
          gsap.fromTo(
            text.querySelectorAll('.sw'),
            { opacity: 0.16 },
            {
              opacity: 1,
              ease: 'none',
              stagger: 0.1,
              scrollTrigger: {
                trigger: text,
                start: 'top 80%',
                end: 'bottom 55%',
                scrub: true,
              },
            },
          );
        });
      });

      return whenReady(start);
    },
    { scope: root, dependencies: [pathname], revertOnUpdate: true },
  );

  return (
    <div className="page" ref={root}>
      <header className={bare ? 'topbar topbar--bare' : 'topbar'}>
        {!bare && (
          <Link
            className="site-mark"
            to="/"
            viewTransition
            aria-label={`${site.name}, home`}
          >
            <img src="/logo.svg" width="28" height="28" alt="" />
          </Link>
        )}
        <nav
          className="topbar__nav"
          aria-label="Main"
          data-reveal={bare ? '' : undefined}
        >
          {sections.map(({ id, label }) => (
            <Link key={id} to={`/#${id}`} onClick={(event) => jump(event, id)}>
              {label}
            </Link>
          ))}
          <a
            href="/javier-vallejo-cv.pdf"
            download
            onClick={() => track('Download CV', { location: 'nav' })}
          >
            CV
          </a>
        </nav>
      </header>
      <main id="main-content">{children}</main>
      <footer className="site-footer">
        <div className="wrap site-footer__inner">
          <span>Updated {__UPDATED__}</span>
          <span className="site-footer__tools">
            React · Three.js · GSAP
            <button type="button" onClick={() => toggleHud()}>
              debug
            </button>
          </span>
        </div>
      </footer>
    </div>
  );
}
