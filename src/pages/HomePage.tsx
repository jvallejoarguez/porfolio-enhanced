import { track } from '@vercel/analytics/react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { Split, Words } from '../components/Motion/Motion';
import { ScreenLink } from '../components/Overlay/Overlay';
import Page from '../components/Page/Page';
import Peers from '../components/Presence/Peers';
import { usePresence } from '../components/Presence/usePresence';
import { jobs } from '../content/experience';
import { layers } from '../content/layers';
import { projects } from '../content/projects';
import { site } from '../content/site';
import { videos, videoThumbnail, videoUrl } from '../content/videos';
import { MARK_PATH, canAnimate, experience } from '../experience/store';

// The first three layers each get a chapter acted out by the hardware; the
// fourth, production, introduces the projects themselves.
const chapters = layers.slice(0, 3);
const production = layers[3];

export default function HomePage() {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const { live, peers, move } = usePresence();
  const count = peers.length + 1;

  const pick = (index: number) => {
    experience.project = index;
    setActive(index);
  };

  // Share this visitor's pointer with everyone else on the page.
  useEffect(() => {
    function share(event: PointerEvent) {
      move(
        event.clientX / window.innerWidth,
        event.clientY / window.innerHeight,
      );
    }
    function hide() {
      move(null, null);
    }
    window.addEventListener('pointermove', share, { passive: true });
    document.documentElement.addEventListener('pointerleave', hide);
    return () => {
      window.removeEventListener('pointermove', share);
      document.documentElement.removeEventListener('pointerleave', hide);
    };
  }, [move]);

  useGSAP(
    () => {
      const { enter, local } = experience;
      for (const key in enter) enter[key as keyof typeof enter] = 0;
      for (const key in local) local[key as keyof typeof local] = 0;
      experience.project = 0;
      experience.home = true;
      const leave = () => {
        experience.home = false;
      };
      if (!canAnimate()) return leave;
      gsap.registerPlugin(ScrollTrigger);

      const watch = (
        vars: ScrollTrigger.Vars,
        write: (progress: number) => void,
      ) => {
        const update = (self: ScrollTrigger) => write(self.progress);
        ScrollTrigger.create({ ...vars, onUpdate: update, onRefresh: update });
      };

      // How far each section has come into view moves the camera from one
      // chapter to the next.
      (Object.keys(enter) as (keyof typeof enter)[]).forEach((key) => {
        const last = key === 'contact';
        watch(
          {
            trigger: `#${key}`,
            start: last ? 'top 90%' : 'top bottom',
            end: last ? 'bottom bottom' : 'top top',
          },
          (progress) => (enter[key] = progress),
        );
      });

      // How far through each pinned section the scroll is drives what
      // happens inside it: the session, the phones, the project.
      (Object.keys(local) as (keyof typeof local)[]).forEach((key) => {
        watch(
          { trigger: `#${key}`, start: 'top top', end: 'bottom bottom' },
          (progress) => {
            local[key] = progress;
            if (key !== 'work') return;
            const index = Math.min(
              Math.floor(progress * projects.length),
              projects.length - 1,
            );
            if (index !== experience.project) {
              experience.project = index;
              setActive(index);
            }
          },
        );
        ScrollTrigger.create({
          trigger: `#${key}`,
          start: 'top 45%',
          end: 'bottom 70%',
          toggleClass: 'is-active',
        });
      });

      ScrollTrigger.refresh();
      return leave;
    },
    { scope: root },
  );

  return (
    <Page bare>
      <div ref={root}>
        <header className="hero">
          <div className="wrap hero__inner">
            <svg
              className="hero__mark"
              viewBox="0 0 96 96"
              aria-hidden="true"
              data-reveal
            >
              <path d={MARK_PATH} />
            </svg>
            <h1 className="display hero__title" data-split>
              <Split>{site.name}</Split>
            </h1>
            <p className="hero__role" data-reveal>
              {site.role}
            </p>
          </div>
          <p className="hero__hint" aria-hidden="true">
            Scroll
          </p>
        </header>

        {chapters.map((layer, index) => (
          <section
            key={layer.key}
            id={layer.key}
            className="chapter"
            aria-labelledby={`${layer.key}-title`}
            style={{ '--accent': layer.color } as CSSProperties}
          >
            <div className="chapter__sticky">
              <div className="wrap chapter__inner">
                <p className="chapter__index" aria-hidden="true">
                  0{index + 1} / 0{chapters.length}
                </p>
                <h2 className="chapter__name" id={`${layer.key}-title`}>
                  {layer.name}
                </h2>
                <p className="chapter__line">{layer.line}</p>
                <p className="chapter__proof">
                  {layer.proof}{' '}
                  <Link to={layer.link.to} viewTransition>
                    {layer.link.label}&nbsp;→
                  </Link>
                </p>
                {layer.key === 'realtime' && live && (
                  <p className="live-count">
                    {count === 1
                      ? 'Just you here · open another tab'
                      : `${count} people here right now`}
                  </p>
                )}
              </div>
            </div>
          </section>
        ))}

        <section
          id="work"
          className="work"
          aria-labelledby="work-title"
          style={{ '--count': projects.length } as CSSProperties}
        >
          <div className="work__sticky">
            <div className="wrap work__inner">
              <p className="chapter__index" aria-hidden="true">
                {production.name} · {production.line}
              </p>
              <h2 className="section-title" id="work-title">
                Work
              </h2>
              <ol className="work__list">
                {projects.map((project, index) => (
                  <li
                    key={project.slug}
                    className={index === active ? 'is-active' : undefined}
                    style={{ '--accent': project.color } as CSSProperties}
                  >
                    <Link
                      to={`/work/${project.slug}/`}
                      viewTransition
                      onPointerEnter={() => pick(index)}
                      onFocus={() => pick(index)}
                    >
                      <span className="work__num" aria-hidden="true">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="work__title">{project.title}</span>
                      <span className="work__year">{project.year}</span>
                      <span className="work__line">{project.line}</span>
                    </Link>
                  </li>
                ))}
              </ol>
              <p className="work__more">
                <a
                  href={site.socialLinks[0].href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track('Open GitHub', { location: 'work' })}
                >
                  Smaller tools and experiments are on GitHub →
                </a>
              </p>
            </div>
          </div>
          <ScreenLink
            to={`/work/${projects[active].slug}/`}
            label={`Open the ${projects[active].title} case study`}
          />
        </section>

        <section id="about" className="about" aria-labelledby="about-title">
          <div className="wrap">
            <h2 className="section-title" id="about-title" data-split>
              <Split>About</Split>
            </h2>
            <div className="about__body">
              <img
                className="about__photo"
                src="/img/pfp.jpg"
                width="979"
                height="1200"
                loading="lazy"
                decoding="async"
                alt="Javier Vallejo"
                data-reveal
              />
              <div>
                <p className="about__lead" data-scrub>
                  <Words>
                    I live in La Línea, on the Spanish side of the border, and
                    cross to Gibraltar for work. I studied web application
                    development at Cesur and finished in 2024 with a 9.8/10,
                    then joined DigitalBeat the same year.
                  </Words>
                </p>
                <p className="about__more" data-reveal>
                  I took <Link to="/work/db-games-grid/">DB Games Grid</Link>{' '}
                  over at version 1.4. For version 3 I took the framework out,
                  and the whole thing is 27 kB gzipped. Outside work I made{' '}
                  <Link to="/work/el-impostor/">El Impostor</Link> and{' '}
                  <Link to="/work/nosotros/">Nosotros</Link>, and I’m building{' '}
                  <Link to="/work/writ-in-water/">Writ in Water</Link>, a
                  roguelite I talk about on YouTube. I also write the automation
                  tools my team uses day to day.
                </p>
              </div>
            </div>

            <div className="devlog" id="devlog">
              <div className="devlog__text">
                <p className="eyebrow" data-reveal>
                  On YouTube · @jvallejodev
                </p>
                <h3 className="devlog__title" data-split>
                  <Split>I’m making a game in public.</Split>
                </h3>
                <p className="devlog__lead" data-reveal>
                  Writ in Water is a dark-fantasy roguelite I’m building in
                  Godot. The devlog follows it from the first build, in Spanish.
                </p>
                <p className="devlog__actions" data-reveal>
                  <a
                    className="button"
                    href={site.socialLinks[2].href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track('Open channel', { location: 'home' })}
                  >
                    Go to the channel
                  </a>
                  <Link
                    className="ghost"
                    to="/work/writ-in-water/"
                    viewTransition
                  >
                    or read the case study
                  </Link>
                </p>
              </div>
              <ul className="devlog__films">
                {videos.map((video) => (
                  <li key={video.id} data-reveal>
                    <a
                      className="devlog__film"
                      href={videoUrl(video)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Watch “${video.title}” on YouTube`}
                      onClick={() => track('Open devlog', { video: video.id })}
                    >
                      <img
                        src={videoThumbnail(video)}
                        width="1280"
                        height="720"
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        alt=""
                      />
                      <span className="devlog__play" aria-hidden="true">
                        <svg viewBox="0 0 24 24">
                          <path d="M8 5.5v13l11-6.5z" />
                        </svg>
                      </span>
                    </a>
                    <p className="devlog__caption">
                      {video.title}
                      <span>{video.length}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <h3 className="list-title" data-reveal>
              Experience
            </h3>
            <ul className="list">
              {jobs.map((job) => (
                <li
                  className="row"
                  key={`${job.company}-${job.period}`}
                  data-reveal
                >
                  <span className="row__meta">{job.period}</span>
                  <span className="row__title">
                    {job.title},{' '}
                    {job.href ? (
                      <a
                        href={job.href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {job.company}
                      </a>
                    ) : (
                      job.company
                    )}
                  </span>
                  <span className="row__note">{job.note}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          id="contact"
          className="contact"
          aria-labelledby="contact-title"
        >
          <div className="wrap contact__inner">
            <h2 className="sr-only" id="contact-title">
              Contact
            </h2>
            <svg
              className="contact__mark"
              viewBox="0 0 96 96"
              aria-hidden="true"
              data-reveal
            >
              <path d={MARK_PATH} />
            </svg>
            <p className="eyebrow" data-reveal>
              Open to full-stack roles and freelance work
            </p>
            <p className="contact__line" data-reveal>
              <a
                className="contact__mail"
                href={`mailto:${site.email}`}
                onClick={() => track('Contact', { method: 'email' })}
              >
                {site.email}
              </a>
            </p>
            <p className="contact__more" data-reveal>
              {site.socialLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {link.label}
                </a>
              ))}
              <a
                href="/javier-vallejo-cv.pdf"
                download
                onClick={() => track('Download CV', { location: 'contact' })}
              >
                One-page CV (PDF)
              </a>
            </p>
          </div>
        </section>
      </div>
      <Peers peers={peers} />
    </Page>
  );
}
