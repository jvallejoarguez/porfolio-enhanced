import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  notFoundRoute,
  prerenderRoutes,
  render,
} from '../.ssr/entry-server.js';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, 'dist');
const template = await readFile(join(dist, 'index.html'), 'utf8');

function escapeAttribute(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function applySeo(html, seo) {
  return html
    .replace(
      /<title>.*?<\/title>/s,
      `<title>${escapeAttribute(seo.title)}</title>`,
    )
    .replace(
      /<meta\s+name="description"\s+content=".*?"\s*\/>/s,
      `<meta name="description" content="${escapeAttribute(seo.description)}" />`,
    )
    .replace(
      /<link\s+rel="canonical"\s+href=".*?"\s*\/>/s,
      `<link rel="canonical" href="${escapeAttribute(seo.canonical)}" />`,
    )
    .replace(
      /<meta\s+property="og:type"\s+content=".*?"\s*\/>/s,
      `<meta property="og:type" content="${seo.type}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content=".*?"\s*\/>/s,
      `<meta property="og:title" content="${escapeAttribute(seo.title)}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content=".*?"\s*\/>/s,
      `<meta property="og:description" content="${escapeAttribute(seo.description)}" />`,
    )
    .replace(
      /<meta\s+property="og:image"\s+content=".*?"\s*\/>/s,
      `<meta property="og:image" content="${escapeAttribute(seo.image)}" />`,
    )
    .replace(
      /<meta\s+property="og:url"\s+content=".*?"\s*\/>/s,
      `<meta property="og:url" content="${escapeAttribute(seo.canonical)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content=".*?"\s*\/>/s,
      `<meta name="twitter:title" content="${escapeAttribute(seo.title)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content=".*?"\s*\/>/s,
      `<meta name="twitter:description" content="${escapeAttribute(seo.description)}" />`,
    )
    .replace(
      /<meta\s+name="twitter:image"\s+content=".*?"\s*\/>/s,
      `<meta name="twitter:image" content="${escapeAttribute(seo.image)}" />`,
    )
    .replace(
      /<meta\s+name="robots"\s+content=".*?"\s*\/>/s,
      seo.noindex
        ? '<meta name="robots" content="noindex" />'
        : '<meta name="robots" content="index, follow, max-image-preview:large" />',
    );
}

for (const route of [...prerenderRoutes, notFoundRoute]) {
  const result = render(route);
  const structuredData = JSON.stringify(result.structuredData).replaceAll(
    '<',
    '\\u003c',
  );
  const page = applySeo(template, result.seo)
    .replace(
      '<!--app-structured-data-->',
      `<script id="structured-data" type="application/ld+json">${structuredData}</script>`,
    )
    .replace('<div id="root"></div>', `<div id="root">${result.html}</div>`);
  const output =
    route === '/'
      ? join(dist, 'index.html')
      : route === notFoundRoute
        ? join(dist, '404.html')
        : join(dist, route.replace(/^\//, ''), 'index.html');

  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, page);
}

const sitemapEntries = prerenderRoutes
  .map((route) => {
    const url =
      route === '/'
        ? 'https://www.jvallejo.dev/'
        : `https://www.jvallejo.dev${route}`;
    return `  <url>\n    <loc>${url}</loc>\n    <changefreq>monthly</changefreq>\n  </url>`;
  })
  .join('\n');

await writeFile(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries}\n</urlset>\n`,
);

await rm(join(root, '.ssr'), { recursive: true, force: true });
console.log(`Prerendered ${prerenderRoutes.length} routes.`);
