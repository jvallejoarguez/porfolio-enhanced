import { track } from '@vercel/analytics/react';
import { useEffect, type CSSProperties } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Split } from '../components/Motion/Motion';
import Page from '../components/Page/Page';
import ProjectPicture from '../components/ProjectPicture/ProjectPicture';
import { getProject, projects } from '../content/projects';
import { experience, paletteFromVar } from '../experience/store';

export default function ProjectPage() {
  const { slug } = useParams();
  const project = getProject(slug);
  const color = project?.color;

  // The scene behind the page follows the project.
  useEffect(() => {
    if (!color) return;
    experience.tint = paletteFromVar(color);
    // The monitor in the scene behind the page shows this project.
    experience.project = Math.max(
      projects.findIndex((item) => item.slug === slug),
      0,
    );
    return () => {
      experience.tint = null;
    };
  }, [color, slug]);

  if (!project) {
    return <Navigate to="/not-found" replace />;
  }

  const currentIndex = projects.findIndex((item) => item.slug === project.slug);
  const nextProject = projects[(currentIndex + 1) % projects.length];

  return (
    <Page>
      <article
        className="case"
        style={{ '--accent': project.color } as CSSProperties}
      >
        <div className="wrap">
          <header className="case__head">
            <p className="eyebrow" data-reveal>
              {project.year}
            </p>
            <h1 className="display case__title" data-split>
              <Split>{project.title}</Split>
            </h1>
            <p className="case__stack" data-reveal>
              {project.stack.join(' · ')}
            </p>
          </header>

          <div className="case__intro" data-reveal>
            <p>{project.intro}</p>
            {project.links.length > 0 && (
              <p className="case__links">
                {project.links.map((link) => (
                  <a
                    key={link.href}
                    className="button button--small"
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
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

        {/* Wide pictures run edge to edge; small ones sit on the project's
            colour. Either way the frame opens out as it is scrolled to. */}
        <figure
          className={`figure${project.compact ? ' figure--compact' : ''}`}
          data-slug={project.slug}
        >
          <div
            className="figure__frame"
            data-expand
            style={
              {
                '--mat': project.color,
                viewTransitionName: `shot-${project.slug}`,
              } as CSSProperties
            }
          >
            <ProjectPicture
              src={project.image}
              fallback={project.fallbackImage}
              alt={project.imageAlt}
              eager
            />
          </div>
          {project.imageCaption && (
            <figcaption className="wrap muted">
              {project.imageCaption}
            </figcaption>
          )}
        </figure>

        <div className="wrap case__sections">
          {project.sections.map((section) => (
            <section
              className="case__section"
              key={section.heading}
              data-reveal
            >
              <h2>{section.heading}</h2>
              <p>{section.text}</p>
            </section>
          ))}
        </div>
      </article>

      <nav className="next wrap" aria-label="More work">
        <Link
          className="next__project"
          to={`/work/${nextProject.slug}/`}
          viewTransition
        >
          <span className="next__title">Next: {nextProject.title} →</span>
        </Link>
        <Link to="/" viewTransition>
          All work
        </Link>
      </nav>
    </Page>
  );
}
