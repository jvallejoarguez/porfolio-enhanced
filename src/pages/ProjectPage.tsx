import { track } from '@vercel/analytics/react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Page from '../components/Page/Page';
import ProjectPicture from '../components/ProjectPicture/ProjectPicture';
import { getProject, projects } from '../content/projects';

/**
 * One project: its object with what it is, the picture at full size, how it
 * was made with the object seen from another angle, and the next one.
 */
export default function ProjectPage() {
  const { slug } = useParams();
  const project = getProject(slug);
  if (!project) return <Navigate to="/not-found" replace />;

  const next = projects[(projects.indexOf(project) + 1) % projects.length];
  const side = project.right ? 'right' : '';

  return (
    <Page slug={project.slug} key={project.slug}>
      <article>
        <section className={side} data-stop={project.slug} data-pose="front">
          <div className="card">
            <div className="text">
              <h1>{project.title}</h1>
              <p>{project.intro}</p>
              {project.links.length > 0 && (
                <p className="links">
                  {project.links.map((link) => (
                    <a
                      key={link.href}
                      href={link.href}
                      onClick={() =>
                        track('Open project link', { project: project.slug })
                      }
                    >
                      {link.label}
                    </a>
                  ))}
                </p>
              )}
            </div>
          </div>
        </section>

        <figure className={project.compact ? 'shot shot--small' : 'shot'}>
          <ProjectPicture
            src={project.image}
            fallback={project.fallbackImage}
            alt={project.imageAlt}
            eager
          />
          {project.imageCaption && (
            <figcaption>{project.imageCaption}</figcaption>
          )}
        </figure>

        <div
          className={`reading ${side}`}
          data-stop={project.slug}
          data-pose="turn"
        >
          <div className="text">
            <ul className="rows">
              <li>
                <span>When</span>
                <span>{project.year}</span>
              </li>
              <li>
                <span>Made with</span>
                <span>{project.stack.join(', ')}</span>
              </li>
            </ul>
            {project.sections.map((section) => (
              <section key={section.heading}>
                <h2>{section.heading}</h2>
                <p>{section.text}</p>
              </section>
            ))}
          </div>
        </div>
      </article>

      <section
        className={next.right ? 'right' : undefined}
        data-stop={next.slug}
        data-pose="front"
        aria-label="Next project"
      >
        <div className="card">
          <div className="text">
            <h2>{next.title}</h2>
            <p>{next.line}</p>
            <p className="go">
              <Link
                to={`/work/${next.slug}/`}
                aria-label={`See how it’s made: ${next.title}`}
              >
                See how it’s made
              </Link>
            </p>
          </div>
        </div>
      </section>
    </Page>
  );
}
