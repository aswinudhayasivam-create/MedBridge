import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';

// The app is served on loopback; all public-network requests are blocked.
// Use a new browser context to prove the first scan does not rely on caches.
const server = await createServer({ server: { port: 0, host: '127.0.0.1' } });
let browser;
try {
  await server.listen();
  const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const context = await browser.newContext();
  const external = [];
  const localAssets = [];
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      external.push(url.href);
      return route.abort();
    }
    if (url.pathname.includes('/ocr/')) localAssets.push(url.pathname);
    await route.continue();
  });
  const page = await context.newPage();
  await page.goto(origin);
  const result = await page.evaluate(async () => {
    const { drawSyntheticLabel, syntheticSample } = await import('/src/lib/synthetic-label.js');
    const { recognizeLabel, extractCandidates } = await import('/src/lib/ocr.js');
    const sample = syntheticSample(new Date('2027-01-31T18:30:00Z'), 'ABC123');
    const canvas = drawSyntheticLabel(document.createElement('canvas'), sample);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const text = await recognizeLabel(blob);
    return { sample, candidates: extractCandidates(text), text };
  });
  assert.deepEqual(result.candidates, result.sample, result.text);
  assert.equal(result.sample.expiry, '2028-02-01');
  assert.equal(external.length, 0, external.join('\n'));
  for (const suffix of ['worker.min.js', 'eng.traineddata.gz', '.wasm.js']) {
    assert.ok(localAssets.some(path => path.endsWith(suffix)), 'Missing local ' + suffix);
  }
  await context.close();
  console.log('Cold-browser OCR matched the generated sample with zero requests to external origins.');

  const missing = await browser.newContext();
  await missing.route('**/ocr/**', route => route.abort());
  const missingPage = await missing.newPage();
  await missingPage.goto(origin);
  const fallback = await missingPage.evaluate(async () => {
    const { recognizeLabel } = await import('/src/lib/ocr.js');
    try {
      await recognizeLabel(new Blob([], { type: 'image/png' }));
      return false;
    } catch {
      return true;
    }
  });
  assert.equal(fallback, true, 'Unavailable local OCR must report an error for manual-entry fallback.');
  await missing.close();
  console.log('Missing OCR worker reports failure, so the donation form permits manual entry.');
} finally {
  if (browser) await browser.close();
  await server.close();
}
