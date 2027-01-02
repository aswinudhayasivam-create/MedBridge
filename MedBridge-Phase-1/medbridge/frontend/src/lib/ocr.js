import { readExpiry } from './expiry.js';
import { OCR_ASSET_PATH } from './ocr-path.js';

// Assisted label OCR is optional and runs entirely on the donor's device.
// The worker, WebAssembly engine and English model ship with this app; first
// use does not contact a CDN. Manual review is always required.
const timeoutMs = 60_000;

export async function recognizeLabel(imageFile, onProgress) {
  const { createWorker } = await import('tesseract.js');
  const assetRoot = new URL(import.meta.env.BASE_URL + OCR_ASSET_PATH + '/', window.location.origin);
  let worker;
  let timer;
  let stopped = false;
  let rejectWorker;
  const workerError = new Promise((_, reject) => { rejectWorker = reject; });
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Label reading timed out')), timeoutMs);
  });

  try {
    // The library can report initialization errors through errorHandler before
    // createWorker settles. Race those errors and a deadline to permit manual entry.
    const startup = createWorker('eng', 1, {
      workerPath: new URL('worker.min.js', assetRoot).href,
      corePath: assetRoot.href,
      langPath: assetRoot.href,
      workerBlobURL: false,
      errorHandler: error => rejectWorker(new Error(String(error))),
      logger: message => {
        if (!stopped && message?.status === 'recognizing text' && typeof onProgress === 'function') {
          onProgress(message.progress);
        }
      },
    }).then(async instance => {
      if (stopped) await instance.terminate();
      else worker = instance;
      return instance;
    });
    await Promise.race([startup, workerError, timeout]);
    const { data } = await Promise.race([worker.recognize(imageFile), workerError, timeout]);
    return data?.text || '';
  } finally {
    stopped = true;
    clearTimeout(timer);
    if (worker) await worker.terminate();
  }
}

const SKIP_NAME = /^(batch|exp|expiry|expires?|mfg|mfd|manufactured|manufacturing|shelf[\s-]*life|use by|best before|expiration|qty|quantity|strip|tablets?|capsules?|each|contains|store|keep|dosage|use before)\b/i;

const batchMarker = /\b(?:batch|lot|b\.?\s?no\.?)\b[\s.:#-]*(?:no\b|number\b)?[\s.:#-]*/i;

export function extractCandidates(text) {
  const lines = String(text || '').split(/\r?\n/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const flat = lines.join('\n');
  const candidates = { name: '', batch: '', ...readExpiry(flat) };
  const batchMatch = batchMarker.exec(flat);
  if (batchMatch) {
    const value = flat.slice(batchMatch.index + batchMatch[0].length);
    const stop = value.search(/\b(?:mfg|mfd|manufactured|exp(?:iry|ires?)?|use before|best before|qty)\b/i);
    const words = (stop < 0 ? value : value.slice(0,stop)).match(/[A-Za-z0-9][A-Za-z0-9/-]{2,19}/g) || [];
    const found = words.find(word => /\d/.test(word) && !/^\d{1,2}[/.-]\d{2,4}$/.test(word));
    if (found) candidates.batch = found.toUpperCase();
  }
  const eligible = lines.filter(line => {
    const letters = line.replace(/[^A-Za-z]/g, '');
    return letters.length >= 3 && line.length <= 60 && !SKIP_NAME.test(line) && !/\blabel\b/i.test(line) && !/\d{1,2}[\/.-]\d{2}/.test(line) && !/\d{4}-\d{2}-\d{2}/.test(line);
  });
  const nameLine = eligible.find(line => /\d+\s?(mg|mcg|ml|g)\b/i.test(line)) || eligible[0];
  if (nameLine) candidates.name = nameLine.replace(/[^A-Za-z0-9 ()+\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 200);
  return candidates;
}
