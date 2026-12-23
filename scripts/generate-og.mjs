// Photographs the top of the home page to public/img/og-card.jpg (1200×630).
// Needs the site running: `npm run dev`, or pass its address.
import { chromium } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(process.argv[2] ?? 'http://localhost:5173/');
await page.waitForSelector('html.desk');
await page.addStyleTag({ content: '.menu { display: none !important; }' });
await page.waitForTimeout(4000);
await page.screenshot({
  path: join(root, 'public/img/og-card.jpg'),
  type: 'jpeg',
  quality: 90,
});
await browser.close();
console.log('Generated public/img/og-card.jpg');
