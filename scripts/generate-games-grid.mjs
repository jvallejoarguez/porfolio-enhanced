// Renders scripts/games-grid/games-grid.html to public/img/games-grid-mockup.jpg.
// Needs a GPU. Run `npm run images` afterwards for the WebP copies.
import { chromium } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({
  viewport: { width: 1424, height: 894 },
  deviceScaleFactor: 1.5,
});
page.on('pageerror', (error) => console.error(error.message));
page.on('console', (m) => m.type() === 'error' && console.error(m.text()));

// Serves the repository to the page, so that it can import three.
await page.route('http://grid.localhost/**', (route) =>
  route.fulfill({ path: join(root, new URL(route.request().url()).pathname) }),
);
await page.goto('http://grid.localhost/scripts/games-grid/games-grid.html');
await page.waitForSelector('body[data-ready]', { timeout: 60_000 });
await page.screenshot({
  path: process.argv[2] ?? join(root, 'public/img/games-grid-mockup.jpg'),
  type: 'jpeg',
  quality: 88,
});
await browser.close();
