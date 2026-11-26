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
  // grafici: [indice del foglio (da 1), definizione]
  const charts = [];
  if (rowsM.length > 1) charts.push([1, { title: 'Spesa di ogni mese (€)', sheet: 'Riepilogo mensile', n: rowsM.length, cat: 'A', catNum: false, fmt: '#,##0 €',
    series: [['C', 'Luce (€)', 'E0A300'], ['E', 'Gas (€)', '2563EB'], ['G', 'Acqua (€)', '0B8A86']].map(([col, name, color]) => ({ col, name, color, vals: rowsM.slice(1).map(r => r[['A', 'B', 'C', 'D', 'E', 'F', 'G'].indexOf(col)]) })),
    cats: rowsM.slice(1).map(r => r[0]), from: [9, 1], to: [21, 22] }]);
  sheets.forEach((s, i) => {
    if (i % 2 || s[1].length < 2) return;
    const k = Object.keys(U)[i / 2], rows = s[1];
    charts.push([i + 2, { title: `${U[k].n}: consumo di ogni giorno (${U[k].u})`, sheet: s[0], n: rows.length, cat: 'A', catNum: true, fmt: '#,##0.0',
      series: [{ col: 'B', name: rows[0][1], color: { luce: 'E0A300', gas: '2563EB', acqua: '0B8A86' }[k], vals: rows.slice(1).map(r => r[1]) }],
      cats: rows.slice(1).map(r => (r[0] - new Date(1899, 11, 30)) / 864e5 | 0), from: [4, 1], to: [17, 22] }]);
  });
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', cellDates: true });
  const out = charts.length ? addCharts(XLSX, buf, charts) : buf;
  const tmp = excelFile + '.tmp.xlsx';
  fs.writeFileSync(tmp, out);
  fs.renameSync(tmp, excelFile);
};

const xe = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function chartXml(c) {
  const q = `'${c.sheet.replace(/'/g, "''")}'`, last = c.n;
  const cat = c.catNum
    ? `<c:cat><c:numRef><c:f>${xe(q)}!$${c.cat}$2:$${c.cat}$${last}</c:f><c:numCache><c:formatCode>dd/mm/yyyy</c:formatCode><c:ptCount val="${c.cats.length}"/>${c.cats.map((v, i) => `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join('')}</c:numCache></c:numRef></c:cat>`
    : `<c:cat><c:strRef><c:f>${xe(q)}!$${c.cat}$2:$${c.cat}$${last}</c:f><c:strCache><c:ptCount val="${c.cats.length}"/>${c.cats.map((v, i) => `<c:pt idx="${i}"><c:v>${xe(v)}</c:v></c:pt>`).join('')}</c:strCache></c:strRef></c:cat>`;
  const ser = c.series.map((s, i) => `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:strRef><c:f>${xe(q)}!$${s.col}$1</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${xe(s.name)}</c:v></c:pt></c:strCache></c:strRef></c:tx>`
    + `<c:spPr><a:solidFill><a:srgbClr val="${s.color}"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>${cat}`
    + `<c:val><c:numRef><c:f>${xe(q)}!$${s.col}$2:$${s.col}$${last}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${s.vals.length}"/>${s.vals.map((v, j) => `<c:pt idx="${j}"><c:v>${+v || 0}</c:v></c:pt>`).join('')}</c:numCache></c:numRef></c:val></c:ser>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart>`
    + `<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="1400" b="1"/></a:pPr><a:r><a:rPr lang="it-IT" sz="1400" b="1"/><a:t>${xe(c.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>`
    + `<c:plotArea><c:layout/><c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${ser}<c:gapWidth val="${c.series.length > 1 ? 80 : 40}"/><c:axId val="5001"/><c:axId val="5002"/></c:barChart>`
    + `<c:catAx><c:axId val="5001"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:numFmt formatCode="${c.catNum ? 'dd/mm' : 'General'}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="5002"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>`
    + `<c:valAx><c:axId val="5002"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="D9D9D9"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="${xe(c.fmt)}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="5001"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx></c:plotArea>`
    + `<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;
}
function drawingXml(from, to) {
  const p = (t, [c, r]) => `<xdr:${t}><xdr:col>${c}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${t}>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:twoCellAnchor editAs="oneCell">${p('from', from)}${p('to', to)}`
    + `<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="Grafico 1"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>`
    + `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>`;
}
function addCharts(XLSX, buf, charts) {
  const CFB = XLSX.CFB, z = CFB.read(buf, { type: 'buffer' });
  const get = p => { const e = CFB.find(z, p); return e ? Buffer.from(e.content).toString('utf8') : null; };
  const put = (p, s) => { const e = CFB.find(z, p); if (e) e.content = Buffer.from(s, 'utf8'); else CFB.utils.cfb_add(z, p, Buffer.from(s, 'utf8')); };
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  let types = get('/[Content_Types].xml');
  charts.forEach(([sheetNo, c], i) => {
    const k = i + 1, sp = `/xl/worksheets/sheet${sheetNo}.xml`, rp = `/xl/worksheets/_rels/sheet${sheetNo}.xml.rels`;
    let sx = get(sp); if (!sx) return;
    put(`/xl/charts/chart${k}.xml`, chartXml(c));
    put(`/xl/drawings/drawing${k}.xml`, drawingXml(c.from, c.to));
    put(`/xl/drawings/_rels/drawing${k}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/chart" Target="../charts/chart${k}.xml"/></Relationships>`);
    let rels = get(rp) || `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
    rels = rels.replace('</Relationships>', `<Relationship Id="rIdGrafico1" Type="${REL}/drawing" Target="../drawings/drawing${k}.xml"/></Relationships>`);
    put(rp, rels);
    if (!/xmlns:r=/.test(sx.slice(0, 600))) sx = sx.replace('<worksheet ', `<worksheet xmlns:r="${REL}" `);
    put(sp, sx.replace('</worksheet>', '<drawing r:id="rIdGrafico1"/></worksheet>'));
    types = types.replace('</Types>', `<Override PartName="/xl/drawings/drawing${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/><Override PartName="/xl/charts/chart${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/></Types>`);
  });
  put('/[Content_Types].xml', types);
  return CFB.write(z, { type: 'buffer', fileType: 'zip', compression: true });
}
