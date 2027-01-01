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

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const SKIP_NAME = /^(batch|exp|expiry|expires?|mfg|manufactured|qty|quantity|strip|tablets?|capsules?|each|contains|store|keep|dosage|use before)\b/i;

function normaliseExpiry(raw) {
  // Only examine the value immediately after the expiry marker. Do not
  // accidentally use an adjacent manufacturing date or another field.
  const text = String(raw || '').trim().replace(/^[:.\s-]+/, '');
  const iso = text.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?(?![\d/-])/);
  const full = text.match(/^(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4}|\d{2})(?!\d)/);
  const numeric = text.match(/^(\d{1,2})\s*[/.-]\s*(\d{4}|\d{2})(?![\d/.-])/);
  const named = text.match(/^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s'./-]*(\d{4}|\d{2})(?!\d)/i);
  let y, m, d = 1;
  if (iso) { y = Number(iso[1]); m = Number(iso[2]); if (iso[3]) d = Number(iso[3]); }
  else if (full) { d = Number(full[1]); m = Number(full[2]); y = Number(full[3]); }
  else if (numeric) { m = Number(numeric[1]); y = Number(numeric[2]); }
  else if (named) { m = MONTHS[named[1].toLowerCase()]; y = Number(named[2]); }
  else return '';
  if (y < 100) y += 2000;
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > new Date(Date.UTC(y, m, 0)).getUTCDate()) return '';
  // Keep the current conservative first-day convention when no day is printed.
  return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}

const expiryMarker = /\b(?:exp(?:iry|ires?)?\b\.?(?:\s*date\b)?|use\s+before|best\s+before)/i;
const batchMarker = /\b(?:batch|lot|b\.?\s?no\.?)\b[\s.:#-]*(?:no\b|number\b)?[\s.:#-]*/i;

export function extractCandidates(text) {
  const lines = String(text || '').split(/\r?\n/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const candidates = { name: '', batch: '', expiry: '' };
  const flat = lines.join('\n');
  const expiryMatch = expiryMarker.exec(flat);
  if (expiryMatch) candidates.expiry = normaliseExpiry(flat.slice(expiryMatch.index + expiryMatch[0].length));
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
