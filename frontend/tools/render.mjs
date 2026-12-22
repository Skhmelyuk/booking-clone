import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
const bundle = await build({ entryPoints: ['tools/rooms.js'], bundle: true, write: false });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text());
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < (i === 0 ? 6 : 4); j++) {
      const bytes = await page.evaluate(
        ([i, j]) => window.draw(i, j === 2 || j === 3 || j === 5, j % 2, j >= 4),
        [i, j],
      );
      writeFileSync('../backend/demo/room-' + i + '-' + j + '.webp', Buffer.from(bytes, 'base64'));
    }
} finally {
  await browser.close();
}
