// Crea il file Excel. Questo file si aggiorna da GitHub insieme allo schermo dell'app.
const U = { luce: { n: 'Luce', u: 'kWh' }, gas: { n: 'Gas', u: 'Smc' }, acqua: { n: 'Acqua', u: 'm³' } };
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const DAY = 864e5;
const pad = n => String(n).padStart(2, '0');
const toN = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / DAY;
const r3 = x => Math.round(x * 1000) / 1000, r2 = x => Math.round(x * 100) / 100;
const jsDate = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), 12);

function daily(list) {
  const a = list.filter(r => r.c == null).sort((x, y) => x.d < y.d ? -1 : 1), m = new Map();
  for (let i = 1; i < a.length; i++) {
    const n0 = toN(a[i - 1].d), n1 = toN(a[i].d), dv = a[i].v - a[i - 1].v;
    if (n1 <= n0 || dv < 0) continue;
    const p = dv / (n1 - n0);
    for (let n = n0 + 1; n <= n1; n++) m.set(n, (m.get(n) || 0) + p);
  }
  for (const r of list) if (r.c != null) { const n = toN(r.d); m.set(n, (m.get(n) || 0) + r.c); }
  return m;
}

module.exports = function writeExcel(XLSX, fs, data, excelFile) {
  const wb = XLSX.utils.book_new();
  const months = new Map(), sheets = [];
  for (const k of Object.keys(U)) {
    const u = U[k].u, pr = data.prices[k] || 0, m = daily(data.r[k]);
    const rowsD = [['Data', `Consumo (${u})`, 'Costo stimato (€)']];
    for (const n of [...m.keys()].sort((a, b) => a - b)) {
      const d = new Date(n * DAY), v = m.get(n);
      rowsD.push([new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12), r3(v), r2(v * pr)]);
      const key = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
      if (!months.has(key)) months.set(key, {});
      months.get(key)[k] = (months.get(key)[k] || 0) + v;
    }
    const rowsI = [['Data', 'Tipo', `Valore (${u})`, 'Nota']];
    for (const r of [...data.r[k]].sort((a, b) => a.d < b.d ? -1 : 1))
      rowsI.push([jsDate(r.d), r.c != null ? 'Consumo del giorno' : 'Lettura contatore', r.c != null ? r.c : r.v, r.n || '']);
    sheets.push([`${U[k].n} - giorni`, rowsD, [12, 16, 18]]);
    sheets.push([`${U[k].n} - dati inseriti`, rowsI, [12, 20, 16, 30]]);
  }
  const rowsM = [['Mese', 'Luce (kWh)', 'Luce (€)', 'Gas (Smc)', 'Gas (€)', 'Acqua (m³)', 'Acqua (€)', 'Totale (€)']];
  for (const key of [...months.keys()].sort()) {
    const o = months.get(key), [y, mo] = key.split('-');
    const row = [`${MESI[+mo - 1]} ${y}`]; let tot = 0;
    for (const k of Object.keys(U)) { const v = o[k] || 0, e = v * (data.prices[k] || 0); tot += e; row.push(r3(v), r2(e)); }
    row.push(r2(tot)); rowsM.push(row);
  }
  const add = (name, rows, widths) => {
    const ws = XLSX.utils.aoa_to_sheet(rows, { cellDates: true, dateNF: 'dd/mm/yyyy' });
    ws['!cols'] = widths.map(w => ({ wch: w }));
    for (const ref of Object.keys(ws)) {
      const c = ws[ref];
      if (c && c.t === 'd') c.z = 'dd/mm/yyyy';
      else if (c && c.t === 'n' && /€/.test(rows[0][XLSX.utils.decode_cell(ref).c] || '')) c.z = '#,##0.00 €';
    }
    XLSX.utils.book_append_sheet(wb, ws, name);
  };
  add('Riepilogo mensile', rowsM, [16, 12, 10, 12, 10, 12, 10, 12]);
  for (const s of sheets) add(...s);
  add('Prezzi', [['Servizio', 'Prezzo (€ per unità)'], ...Object.keys(U).map(k => [`${U[k].n} (€/${U[k].u})`, data.prices[k] || 0])], [20, 20]);
  const tmp = excelFile + '.tmp.xlsx';
  XLSX.writeFile(wb, tmp, { cellDates: true });
  fs.renameSync(tmp, excelFile);
};
