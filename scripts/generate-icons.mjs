// Renders public/favicon.svg to the bitmap icons that need one: favicon.ico
// (16, 32 and 48 px) and apple-touch-icon.png (180 px, square, because iOS
// rounds the corners itself). Usage: node scripts/generate-icons.mjs
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = join(
  dirname(dirname(fileURLToPath(import.meta.url))),
  'public',
);
const svg = await readFile(join(publicDir, 'favicon.svg'), 'utf8');
const browser = await chromium.launch();

async function render(size, source = svg) {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
  });
  await page.setContent(
    `<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${source}`,
  );
  const png = await page.screenshot({ omitBackground: true });
  await page.close();
  return png;
}

const sizes = [16, 32, 48];
const images = [];
for (const size of sizes) images.push(await render(size));

// ICO: a 6-byte header, one 16-byte entry per image, then the PNGs.
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
images.forEach((png, index) => {
  const entry = 6 + 16 * index;
  header.writeUInt8(sizes[index], entry);
  header.writeUInt8(sizes[index], entry + 1);
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(png.length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += png.length;
});
await writeFile(
  join(publicDir, 'favicon.ico'),
  Buffer.concat([header, ...images]),
);
await writeFile(
  join(publicDir, 'apple-touch-icon.png'),
  await render(180, svg.replace(/ rx="\d+"/, '')),
);

await browser.close();
console.log('Generated public/favicon.ico and public/apple-touch-icon.png');
