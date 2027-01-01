// Date-only values use the same Asia/Kolkata calendar as the donation backend.
export function syntheticSample(reference = new Date(), identifier = crypto.randomUUID().slice(0, 8)) {
  const calendar = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: 'numeric',
  }).formatToParts(reference);
  const year = Number(calendar.find(part => part.type === 'year').value);
  const month = Number(calendar.find(part => part.type === 'month').value);
  // The first of the month a year ahead always exceeds the three-month rule,
  // including when the current month ends and where UTC+05:30 changes the day.
  const expiry = new Date(Date.UTC(year + 1, month - 1, 1)).toISOString().slice(0, 10);
  const code = identifier.toUpperCase();
  return {
    name: 'Fictional tablets 500 mg ' + code,
    batch: 'DEMO-' + code,
    expiry,
  };
}

export function drawSyntheticLabel(canvas, sample) {
  canvas.width = 1200;
  canvas.height = 520;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Label generation unavailable');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#1a352a';
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
  ctx.fillStyle = '#1a352a';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText('SYNTHETIC DEMO LABEL - NOT FOR MEDICAL USE', 54, 82);
  ctx.fillStyle = '#000';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(sample.name, 54, 190, canvas.width - 108);
  ctx.font = '40px monospace';
  ctx.fillText('Batch: ' + sample.batch, 54, 272);
  ctx.fillText('Expiry: ' + sample.expiry, 54, 350);
  ctx.font = '30px sans-serif';
  ctx.fillText('No active medicine. No patient information.', 54, 454);
  return canvas;
}

export function downloadSyntheticLabel(sample) {
  const canvas = drawSyntheticLabel(document.createElement('canvas'), sample);
  const link = document.createElement('a');
  link.download = 'demo-synthetic-label.png';
  link.href = canvas.toDataURL('image/png');
  document.body.append(link);
  try { link.click(); } finally { link.remove(); }
}
