// OCR is an untrusted suggestion. Match only exact values (case/space aside),
// including the complete expiry date; do not treat a partial name as a match.
const normalize = value => String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

export function compareLabelField(typed, read) {
  const candidate = normalize(read);
  if (!candidate) return 'Not read';
  const entered = normalize(typed);
  if (!entered) return 'Not entered';
  return entered === candidate ? 'Matches entry' : 'Different from entry';
}
