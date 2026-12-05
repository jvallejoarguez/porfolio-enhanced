// Makes the small images the 3D scene uses, from the full-size project
// pictures in public/img: one WebP per project, no wider than the display's
// canvas, and one strip of square icons for the dock. Also writes WebP
// copies of the largest page pictures. Run it after changing a project
// picture: `npm run images`.
import { chromium } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const publicDir = join(root, 'public');
const source = await readFile(join(root, 'src/content/projects.ts'), 'utf8');
const projects = [
  ...source.matchAll(/slug: '([^']+)'[\s\S]*?fallbackImage: '([^']+)'/g),
].map(([, slug, image]) => ({ slug, image }));

const MAX_WIDTH = 1280;
const ICON = 96;
const DOCK = 7;
// Page pictures heavy enough to be worth a WebP copy beside the original.
const PAGE = ['db-games-grid.jpg', 'morrow-lab.jpg', 'gym-recomp.png'];

const mime = (file) =>
  ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' })[
    extname(file)
  ];
const dataUrl = async (file) =>
  `data:${mime(file)};base64,${(await readFile(join(publicDir, file))).toString('base64')}`;
const save = (file, url) =>
  writeFile(join(publicDir, file), Buffer.from(url.split(',')[1], 'base64'));

const browser = await chromium.launch();
const page = await browser.newPage();
await mkdir(join(publicDir, 'img/scene'), { recursive: true });

/** Re-encodes one image as WebP, scaled down to `maxWidth` if it is wider. */
const encode = (url, maxWidth, quality, crisp) =>
  page.evaluate(
    async ({ url, maxWidth, quality, crisp }) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const scale = Math.min(1, maxWidth / image.naturalWidth);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      const context = canvas.getContext('2d');
      context.imageSmoothingEnabled = !crisp;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', quality);
    },
    { url, maxWidth, quality, crisp },
  );

for (const { slug, image } of projects) {
  const pixelArt = slug === 'writ-in-water';
  await save(
    `img/scene/${slug}.webp`,
    await encode(
      await dataUrl(image),
      MAX_WIDTH,
      pixelArt ? 0.92 : 0.8,
      pixelArt,
    ),
  );
}

// The dock: the top of each picture, cropped square, side by side.
const icons = await Promise.all(
  projects.slice(0, DOCK).map(({ image }) => dataUrl(image)),
);
await save(
  'img/scene/dock.webp',
  await page.evaluate(
    async ({ icons, size }) => {
      const canvas = document.createElement('canvas');
      canvas.width = size * icons.length;
      canvas.height = size;
      const context = canvas.getContext('2d');
      context.imageSmoothingQuality = 'high';
      for (const [i, url] of icons.entries()) {
        const image = new Image();
        image.src = url;
        await image.decode();
        const side = Math.min(image.naturalWidth, image.naturalHeight);
        context.drawImage(
          image,
          (image.naturalWidth - side) / 2,
          0,
          side,
          side,
          i * size,
          0,
          size,
          size,
        );
      }
      return canvas.toDataURL('image/webp', 0.82);
    },
    { icons, size: ICON },
  ),
);

for (const file of PAGE) {
  await save(
    `img/${file.replace(/\.\w+$/, '.webp')}`,
    await encode(await dataUrl(`img/${file}`), 4096, 0.82, false),
  );
}

await browser.close();
console.log(
  `Wrote ${projects.length} scene images, the dock and ${PAGE.length} page images.`,
);
