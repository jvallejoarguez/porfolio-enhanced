import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { projects } from '../../content/projects';
import { site } from '../../content/site';
import { MARK_PATH } from '../../experience/store';

interface PageProps {
  children: ReactNode;
  /** The project this page is about. Without one, it is the desk itself. */
  slug?: string;
}

/** A page and the menu under it. On the desk the menu moves along it; elsewhere it changes page. */
export default function Page({ children, slug }: PageProps) {
  return (
    <>
      <main id="main-content" className={slug ? 'page' : undefined}>
        {children}
      </main>
      <nav className="menu" aria-label="Main">
        {slug && (
          <Link
            className="menu__mark"
            to={`/#${slug}`}
            aria-label={`${site.name}, home`}
          >
            <svg viewBox="0 0 96 96" aria-hidden="true">
              <path d={MARK_PATH} />
            </svg>
          </Link>
        )}
        {projects.map((project) => (
          <Link
            key={project.slug}
            data-to={project.slug}
            to={slug ? `/work/${project.slug}/` : `/#${project.slug}`}
            replace={!slug}
            aria-current={project.slug === slug ? 'page' : undefined}
          >
            {project.title}
          </Link>
        ))}
        <Link data-to="about" to="/#about" replace={!slug}>
          About
        </Link>
        <Link data-to="contact" to="/#contact" replace={!slug}>
          Contact
        </Link>
      </nav>
    </>
  );
}
