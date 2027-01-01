import { createReadStream, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OCR_ASSET_PATH } from '../src/lib/ocr-path.js';

const require = createRequire(import.meta.url);

function assetSources() {
  const tesseract = dirname(require.resolve('tesseract.js/package.json'));
  const core = dirname(require.resolve('tesseract.js-core/package.json', { paths: [tesseract] }));
  const language = dirname(require.resolve('@tesseract.js-data/eng/package.json'));
  const files = {
    'notice.txt': fileURLToPath(new URL('./ocr-notice.txt', import.meta.url)),
    'worker.min.js': join(tesseract, 'dist/worker.min.js'),
    'worker.min.js.LICENSE.txt': join(tesseract, 'dist/worker.min.js.LICENSE.txt'),
    'tesseract-license.txt': join(tesseract, 'LICENSE.md'),
    'tesseract-core-license.txt': join(core, 'LICENSE'),
    'eng.traineddata.gz': join(language, '4.0.0_best_int/eng.traineddata.gz'),
  };
  for (const variant of ['lstm', 'simd-lstm', 'relaxedsimd-lstm']) {
    const name = `tesseract-core-${variant}.wasm.js`;
    files[name] = join(core, name);
  }
  return files;
}

// Serve only these explicitly selected files in dev and emit the same files
// into production output. No CDN URL, remote copy step or vendored binaries.
export function localOcrAssets() {
  const files = assetSources();
  return {
    name: 'medbridge-local-ocr-assets',
    configureServer(server) {
      const root = server.config.base + OCR_ASSET_PATH + '/';
      server.middlewares.use((request, response, next) => {
        const name = request.url?.split('?')[0];
        if (!name?.startsWith(root) || !['GET', 'HEAD'].includes(request.method)) return next();
        const asset = name.slice(root.length);
        if (!Object.hasOwn(files, asset)) return next();
        response.setHeader('Content-Type', asset.endsWith('.js')
          ? 'application/javascript' : asset.endsWith('.gz')
            ? 'application/octet-stream' : 'text/plain');
        response.setHeader('Cache-Control', 'no-store');
        if (request.method === 'HEAD') return response.end();
        const stream = createReadStream(files[asset]);
        stream.on('error', () => {
          if (!response.headersSent) response.statusCode = 404;
          response.end();
        });
        stream.pipe(response);
      });
    },
    generateBundle() {
      for (const [name, path] of Object.entries(files)) {
        this.emitFile({ type: 'asset', fileName: OCR_ASSET_PATH + '/' + name, source: readFileSync(path) });
      }
    },
  };
}
