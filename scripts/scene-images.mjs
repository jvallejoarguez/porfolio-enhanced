// Writes WebP copies of the project pictures that are heavy enough to be worth
// it. The desk and the project pages load these. Run it after changing one of
// those pictures: `npm run images`.
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const publicDir = join(root, 'public');
const PAGE = ['games-grid-mockup.jpg', 'morrow-lab.jpg', 'writ-in-water.jpg'];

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

/** Re-encodes one image as WebP. */
const encode = (url) =>
  page.evaluate(async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.82);
  }, url);

for (const file of PAGE) {
  await save(
    `img/${file.replace(/\.\w+$/, '.webp')}`,
    await encode(await dataUrl(`img/${file}`)),
  );
}

await browser.close();
console.log(`Wrote ${PAGE.length} WebP images.`);
