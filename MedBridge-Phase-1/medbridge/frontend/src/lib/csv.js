// Adapted from the supplied upgrade: quote all fields and prevent spreadsheet
// formula injection, including a formula preceded by whitespace/control chars.
function cell(value) {
  const original = String(value ?? '');
  const dangerous = /^[\s\u0000-\u001f\u007f]*[=+\-@]/u.test(original) || /^[\t\r\n]/.test(original);
  return '"' + (dangerous ? "'" + original : original).replaceAll('"', '""') + '"';
}

export function collectionsCsv(records) {
  const columns = [
    ['Request ID', 'request_id'], ['Medicine', 'medicine_name'],
    ['Quantity', 'quantity'], ['Unit', 'unit'], ['Collected at (as returned by API)', 'completed_at'],
  ];
  const rows = records.filter(record => record.status === 'COLLECTED');
  return [columns.map(([label]) => cell(label)), ...rows.map(row => columns.map(([, key]) => cell(row[key])))]
    .map(line => line.join(',')).join('\r\n');
}

export function downloadCollectionsCsv(records) {
  const url = URL.createObjectURL(new Blob(['\ufeff', collectionsCsv(records)], {type:'text/csv;charset=utf-8'}));
  const link = Object.assign(document.createElement('a'), {href:url, download:'medbridge-demo-collections.csv'});
  document.body.append(link);
  try { link.click(); }
  finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url),1000); }
}
