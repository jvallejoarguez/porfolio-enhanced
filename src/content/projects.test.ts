import { describe, expect, it } from 'vitest';
import { projects } from './projects';

describe('project content', () => {
  it('uses unique route slugs', () => {
    const slugs = projects.map((project) => project.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('gives every case study an intro and at least one section', () => {
    for (const project of projects) {
      expect(project.intro.length).toBeGreaterThan(60);
      expect(project.sections.length).toBeGreaterThan(0);
    }
  });

  it('links out from every project except the private ones', () => {
    const unlinked = projects
      .filter((project) => project.links.length === 0)
      .map((project) => project.slug);
    expect(unlinked).toEqual(['gym-recomp', 'morrow-lab']);
  });
});
