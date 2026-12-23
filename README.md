# Javier Vallejo portfolio

The portfolio of Javier Vallejo, a software engineer based in La Línea de la Concepción and working in Gibraltar. The home page is a dark desk modelled in code, with one object for each project: a monitor, a handheld, four phones, a laptop, a timer, a padlock. The camera moves along it as you scroll, and goes straight to whatever you click. Each project page opens on its own object. The content itself is plain pre-rendered HTML. Built with React, TypeScript and Vite, with Three.js for the desk and Lenis for smooth scrolling.

## What is included

- Homepage with one stop per project, an about section and contact, and a fixed menu at the bottom
- The desk (`src/experience/`): `kit.ts` holds the shapes and the studio lighting, `objects.ts` builds the objects, `desk.ts` builds the room, moves the camera and draws it, `Stage.tsx` keeps it mounted from one page to the next. It lowers its resolution on slow devices, honours reduced motion, and without WebGL the pages are plain text on black
- A section with a `data-stop` attribute is a place where the camera stops; `data-pose` marks the ones on a project page
- Dedicated, shareable case-study routes under `/work/:slug/`
- Pre-rendered HTML, route-specific metadata, structured data, and sitemap entries
- Accessible keyboard navigation, persistent project actions, reduced-motion support, and responsive layouts
- Extracted project, experience, and site content
- Optimized AVIF assets with browser fallbacks
- Downloadable one-page CV
- Vercel page analytics and privacy-safe interaction events for case-study, CV, and contact actions
- Unit, content-integrity, end-to-end, accessibility, and broken-link checks
- GitHub Actions validation

## Local development

```bash
npm install
npm run dev
```

The app runs at `http://localhost:5173` by default.

## Quality commands

```bash
npm run typecheck     # TypeScript project references
npm run lint          # ESLint
npm run test:run      # Vitest and Testing Library
npm run build         # Client build, SSR build, and static pre-render
npm run test:e2e      # Playwright and axe accessibility checks
npm run check:links   # External portfolio link validation
npm run images        # Rebuild the WebP copies after changing a project picture
npm run validate      # Lint, unit tests, and production build
```

Playwright requires a browser installation on a new machine:

```bash
npx playwright install chromium
```

## Content architecture

Content is deliberately separated from layout code:

```text
src/content/site.ts        Identity, availability, and contact details
src/content/projects.ts    Project cards and complete case-study narratives
src/content/experience.ts  Roles, outcomes, dates, and references
```

To add a project, add one typed object to `src/content/projects.ts`. It will automatically get a stop on the homepage, receive a `/work/:slug/` route, be included in the pre-rendered build, and be added to the generated sitemap.

## Rendering architecture

- `src/main.tsx` hydrates pre-rendered HTML in production and mounts normally during development.
- `src/entry-server.tsx` renders the same route tree using `StaticRouter`.
- `scripts/prerender.mjs` builds static HTML for every known route, injects metadata and JSON-LD, and regenerates the production sitemap.
- `src/components/Seo/Seo.tsx` keeps metadata accurate during client-side navigation.

This keeps the deployment fully static while giving recruiters and search engines useful HTML before JavaScript executes.

## CV

The website now uses a black-and-white, single-column Harvard-style technical CV. Generate its editable DOCX with:

```bash
python3 scripts/generate-harvard-cv.py
```

The source artifact is written to `output/docx/javier-vallejo-cv-harvard.docx`. Render that file to PDF, copy the result to `output/pdf/javier-vallejo-cv-harvard.pdf`, and publish the same PDF as both `public/javier-vallejo-cv-harvard.pdf` and `public/javier-vallejo-cv.pdf`.

The previous designed CV remains available as `public/javier-vallejo-cv-colour.pdf`. Its ReportLab generator is kept separately:

```bash
python3 scripts/generate-cv.py
```

The website download links continue to use `public/javier-vallejo-cv.pdf`, which is now the Harvard-style version.

## Deployment

Vercel serves the `dist` directory produced by `npm run build`. Security and caching headers live in `vercel.json`. Every project route is emitted as a nested `index.html`, so direct visits do not depend on an SPA fallback.

## Maintenance checklist

- Add controlled performance measurements when a comparable baseline and test definition are available.
- Run `npm run check:links` before publishing content updates.
- Run `npm run images` after changing a project picture: the desk and the project pages load the WebP copies.
- Run `node scripts/generate-og.mjs` with the dev server up after changing the desk, so the share image matches it.
- Run `node scripts/generate-icons.mjs` after changing `public/favicon.svg`, so `favicon.ico` and `apple-touch-icon.png` match it.
- Keep project outcomes and current-role dates fresh.
- Run `npm audit` and update dependencies deliberately; major framework migrations should remain separate from content changes.
- Update the CV whenever experience content materially changes.
