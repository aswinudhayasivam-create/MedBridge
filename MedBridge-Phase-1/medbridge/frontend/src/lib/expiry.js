// Read only the field attached to an expiry cue. Never search ahead for a date.
const marker = /\b(?:exp(?:iry|iration|ires?)?\.?(?:\s*date)?|use\s+(?:by|before)|best\s+before(?:\s+end)?)(?![a-z])/gi;
const months = 'january february march april may june july august september october november december'.split(' ');

function calendar(year, month, day) {
  const y = year.length === 2 ? 2000 + Number(year) : Number(year);
  if (y < 2000 || y > 2100 || month < 1 || month > 12) return '';
  const last = new Date(Date.UTC(y, month, 0)).getUTCDate();
  const d = day ?? last;
  if (d < 1 || d > last) return '';
  return new Date(Date.UTC(y, month - 1, d)).toISOString().slice(0, 10);
}

function parseField(raw) {
  const text = raw.trimStart().replace(/^[:.\s-]+/, '');
  const hint = text.match(/^\(?(mm[/.-]dd|dd[/.-]mm)[/.-](?:yyyy|yy)\)?[\s:.-]*/i);
  const value = text.slice(hint?.[0].length ?? 0);
  // Reject a damaged longer date instead of treating its prefix as MM/YY.
  const number = value.match(/^(\d{1,4})\s*[/.-]\s*(\d{1,4})(?:\s*[/.-]\s*(\d{1,4}))?/);
  const named = value.match(/^(?:(\d{1,2})[\s./-]*)?([a-z]{3,9})[\s'./-]*(?:(\d{1,2})[,\s./-]+)?(\d{4}|\d{2})/i);
  const match = number || named;
  if (!match || /^(?:\w|\s*[/.-]|\s+\d)/.test(value.slice(match[0].length))) return {};
  if (named && !hint) {
    const [, before, token, after, year] = named;
    if (before && after) return {};
    const name = token.toLowerCase();
    const month = months.findIndex(m => name === m || name === m.slice(0, 3) || (name === 'sept' && m === 'september')) + 1;
    const day = before ?? after;
    return { expiry: calendar(year, month, day == null ? undefined : Number(day)) };
  }
  if (!number) return {};
  const [, first, second, third] = number;
  if (!hint && first.length === 4 && second.length <= 2 && (!third || third.length <= 2)) {
    return { expiry: calendar(first, +second, third ? +third : undefined) };
  }
  if (first.length > 2 || ![2, 4].includes((third ?? second).length)) return {};
  if (!third) return hint ? {} : { expiry: calendar(second, +first) };
  if (second.length > 2) return {};
  const dayFirst = calendar(third, +second, +first);
  const monthFirst = calendar(third, +first, +second);
  if (hint) return { expiry: /^mm/i.test(hint[1]) ? monthFirst : dayFirst };
  if (dayFirst && monthFirst && dayFirst !== monthFirst) {
    return {
      expiry: dayFirst,
      expiryNotice: 'Uncertain expiry. Shown day first. Month first would be ' + monthFirst + '. Check the printed format and enter the date yourself.',
    };
  }
  return { expiry: dayFirst || monthFirst };
}

export function readExpiry(text) {
  const fields = Array.from(text.matchAll(marker), m => parseField(text.slice(m.index + m[0].length)));
  if (fields.length && fields.every(f => f.expiry && f.expiry === fields[0].expiry)) {
    return fields.find(f => f.expiryNotice) ?? fields[0];
  }
  if (!fields.some(f => f.expiry) && /\b(?:mfg|mfd|manufactured|manufacturing)\b/i.test(text)
      && /\b(?:shelf[\s-]*life|\d+\s*(?:months?|mos?|years?|yrs?|days?))\b/i.test(text)) {
    return { expiry: '', expiryNotice: 'Only a manufacturing date and shelf life were found. Check the label and enter the expiry manually.' };
  }
  return fields.length
    ? { expiry: '', expiryNotice: 'The expiry is unclear or conflicting. Check the label and enter it manually.' }
    : { expiry: '' };
}
