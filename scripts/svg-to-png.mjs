import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(process.cwd());
const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SVG_FILE = path.join(ROOT, 'output', 'sticker-too-glam.svg');
const PNG_FILE = path.join(ROOT, 'output', 'sticker-too-glam.png');
const WIDTH = 4500;
const HEIGHT = 5400;

/**
 * Convert the TeePublic sticker SVG to a PNG at 4500x5400px
 * using the project's existing puppeteer-core + Chrome setup.
 */
async function convert() {
  if (!fs.existsSync(SVG_FILE)) {
    throw new Error(`SVG not found: ${SVG_FILE}`);
  }

  const svgContent = fs.readFileSync(SVG_FILE, 'utf-8');

  // Wrap SVG in a full-bleed HTML page with transparent background
  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: transparent; }
  svg { width: 100%; height: 100%; display: block; }
</style>
</head>
<body>
${svgContent}
</body>
</html>`;

  const htmlFile = path.join(ROOT, 'output', '_sticker-render.html');
  fs.writeFileSync(htmlFile, html);

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: [
      `--window-size=${WIDTH},${HEIGHT}`,
      '--hide-scrollbars',
      '--disable-dev-shm-usage',
      '--no-sandbox',
    ],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
    await page.goto(`file://${htmlFile}`, { waitUntil: 'networkidle0' });

    // Give fonts a moment to load
    await new Promise((r) => setTimeout(r, 1500));

    await page.screenshot({
      path: PNG_FILE,
      type: 'png',
      fullPage: false,
      omitBackground: true, // transparent background
    });

    console.log(`✅ PNG saved: ${PNG_FILE}`);
    console.log(`   Size: ${WIDTH}×${HEIGHT}px`);
    console.log(`   Format: PNG with transparency`);
  } finally {
    await browser.close();
    // Clean up temp HTML
    try { fs.unlinkSync(htmlFile); } catch { /* ignore */ }
  }
}

convert().catch((err) => {
  console.error('❌ Conversion failed:', err.message);
  process.exit(1);
});