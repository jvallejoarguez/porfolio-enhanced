import { track } from '@vercel/analytics/react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import Page from '../components/Page/Page';
import Peers from '../components/Presence/Peers';
import { usePresence } from '../components/Presence/usePresence';
import { jobs } from '../content/experience';
import { projects } from '../content/projects';
import { site } from '../content/site';

const youtube = site.socialLinks.find((link) => link.label === 'YouTube')!;

// Each section with a `data-stop` is a place on the desk where the camera
// stops. See experience/desk.ts.
export default function HomePage() {
  const { peers, move } = usePresence();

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

  return (
    <Page>
      <section className="hero" data-stop="home">
        <div className="card">
          <div className="text">
            <p>{site.role}</p>
          </div>
          {/* Until the desk is up, and if it never is, the name is here. */}
          <h1>{site.name}</h1>
        </div>
      </section>

      {projects.map((project) => (
        <section
          key={project.slug}
          id={project.slug}
          className={project.right ? 'right' : undefined}
          data-stop={project.slug}
        >
          <div className="card">
            <div className="text">
              <h2>{project.title}</h2>
              <p>{project.line}</p>
              <p className="go">
                <Link
                  to={`/work/${project.slug}/`}
                  aria-label={`See how it’s made: ${project.title}`}
                >
                  See how it’s made
                </Link>
              </p>
            </div>
          </div>
        </section>
      ))}

      <section id="about" className="about right" data-stop="about">
        <div className="card">
          <div className="text">
            <h2>I live in La&nbsp;Línea and work in Gibraltar</h2>
            <p>
              I studied web application development, finished in 2024 with a
              9.8/10 and joined DigitalBeat the same year. Outside work I’m
              making a roguelike,{' '}
              <a href={youtube.href}>in the open on YouTube</a>.
            </p>
            <ul className="rows">
              {jobs.map((job) => (
                <li key={`${job.company}-${job.period}`}>
                  <span>{job.period}</span>
                  <span>
                    {job.title}, {job.company}
                  </span>
                </li>
              ))}
            </ul>
            <p className="go">
              <a
                href="/javier-vallejo-cv.pdf"
                download
                onClick={() => track('Download CV', { location: 'about' })}
              >
                Download my CV
              </a>
            </p>
          </div>
        </div>
      </section>

      <section id="contact" className="contact" data-stop="contact">
        <div className="card">
          <div className="text">
            <h2>
              <a
                href={`mailto:${site.email}`}
                onClick={() => track('Contact', { method: 'email' })}
              >
                {site.email}
              </a>
            </h2>
            <p className="links">
              {site.socialLinks.map((link) => (
                <a key={link.href} href={link.href}>
                  {link.label}
                </a>
              ))}
              <a
                href="/javier-vallejo-cv.pdf"
                download
                onClick={() => track('Download CV', { location: 'contact' })}
              >
                CV
              </a>
            </p>
          </div>
        </div>
      </section>
      <Peers peers={peers} />
    </Page>
  );
}
