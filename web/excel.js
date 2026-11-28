// Crea il file Excel della luce, con grafici a colonne e a linea.
// Questo file si aggiorna da GitHub insieme allo schermo dell'app.
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const DAY = 864e5, COLOR = 'E0A300', LINE = 'B07A00';
const pad = n => String(n).padStart(2, '0');
const toN = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / DAY;
const r3 = x => Math.round(x * 1000) / 1000, r2 = x => Math.round(x * 100) / 100;
const jsDate = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), 12);
const serial = d => Math.round((d - new Date(1899, 11, 30)) / DAY);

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
  const list = (data.r && data.r.luce) || [], pr = (data.prices && data.prices.luce) || 0, m = daily(list);
  const wb = XLSX.utils.book_new(), months = new Map();
  const rowsD = [['Data', 'Consumo (kWh)', 'Costo stimato (€)']];
  for (const n of [...m.keys()].sort((a, b) => a - b)) {
    const d = new Date(n * DAY), v = m.get(n);
    rowsD.push([new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12), r3(v), r2(v * pr)]);
    const key = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
    months.set(key, (months.get(key) || 0) + v);
  }
  const rowsM = [['Mese', 'Consumo (kWh)', 'Spesa (€)']];
  for (const key of [...months.keys()].sort()) { const [y, mo] = key.split('-'), v = months.get(key); rowsM.push([`${MESI[+mo - 1]} ${y}`, r3(v), r2(v * pr)]); }
  const rowsI = [['Data', 'Tipo', 'Valore (kWh)', 'Nota']];
  for (const r of [...list].sort((a, b) => a.d < b.d ? -1 : 1))
    rowsI.push([jsDate(r.d), r.c != null ? 'Consumo del giorno' : 'Lettura contatore', r.c != null ? r.c : r.v, r.n || '']);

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
  add('Riepilogo mensile', rowsM, [18, 16, 12]);
  add('Giorno per giorno', rowsD, [12, 16, 18]);
  add('Dati scritti', rowsI, [12, 20, 16, 30]);
  add('Prezzo', [['Servizio', 'Prezzo (€ per kWh)'], ['Luce', pr]], [14, 20]);

  const charts = {};   // numero del foglio -> elenco di grafici
  if (rowsM.length > 1) {
    const cats = rowsM.slice(1).map(r => r[0]);
    charts[1] = [
      { type: 'bar', title: 'Spesa della luce di ogni mese (€)', sheet: 'Riepilogo mensile', n: rowsM.length, catNum: false, cats, col: 'C', name: 'Spesa (€)', vals: rowsM.slice(1).map(r => r[2]), fmt: '#,##0 €', from: [4, 1], to: [15, 20] },
      { type: 'line', title: 'Consumo di ogni mese (kWh)', sheet: 'Riepilogo mensile', n: rowsM.length, catNum: false, cats, col: 'B', name: 'Consumo (kWh)', vals: rowsM.slice(1).map(r => r[1]), fmt: '#,##0', from: [4, 21], to: [15, 40] }];
  }
  if (rowsD.length > 1) {
    const cats = rowsD.slice(1).map(r => serial(r[0]));
    charts[2] = [
      { type: 'bar', title: 'Consumo di ogni giorno (kWh)', sheet: 'Giorno per giorno', n: rowsD.length, catNum: true, cats, col: 'B', name: 'Consumo (kWh)', vals: rowsD.slice(1).map(r => r[1]), fmt: '#,##0.0', from: [4, 1], to: [18, 20] },
      { type: 'line', title: 'Andamento giorno per giorno (kWh)', sheet: 'Giorno per giorno', n: rowsD.length, catNum: true, cats, col: 'B', name: 'Consumo (kWh)', vals: rowsD.slice(1).map(r => r[1]), fmt: '#,##0.0', from: [4, 21], to: [18, 40] }];
  }
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', cellDates: true });
  const out = Object.keys(charts).length ? addCharts(XLSX, buf, charts) : buf;
  const tmp = excelFile + '.tmp.xlsx';
  fs.writeFileSync(tmp, out);
  fs.renameSync(tmp, excelFile);
};

const xe = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function chartXml(c) {
  const q = xe(`'${c.sheet.replace(/'/g, "''")}'`), last = c.n;
  const cat = c.catNum
    ? `<c:cat><c:numRef><c:f>${q}!$A$2:$A$${last}</c:f><c:numCache><c:formatCode>dd/mm/yyyy</c:formatCode><c:ptCount val="${c.cats.length}"/>${c.cats.map((v, i) => `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join('')}</c:numCache></c:numRef></c:cat>`
    : `<c:cat><c:strRef><c:f>${q}!$A$2:$A$${last}</c:f><c:strCache><c:ptCount val="${c.cats.length}"/>${c.cats.map((v, i) => `<c:pt idx="${i}"><c:v>${xe(v)}</c:v></c:pt>`).join('')}</c:strCache></c:strRef></c:cat>`;
  const tx = `<c:tx><c:strRef><c:f>${q}!$${c.col}$1</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${xe(c.name)}</c:v></c:pt></c:strCache></c:strRef></c:tx>`;
  const val = `<c:val><c:numRef><c:f>${q}!$${c.col}$2:$${c.col}$${last}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${c.vals.length}"/>${c.vals.map((v, j) => `<c:pt idx="${j}"><c:v>${+v || 0}</c:v></c:pt>`).join('')}</c:numCache></c:numRef></c:val>`;
  const many = c.vals.length > 40;
  const plot = c.type === 'line'
    ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/><c:ser><c:idx val="0"/><c:order val="0"/>${tx}<c:spPr><a:ln w="28575" cap="rnd"><a:solidFill><a:srgbClr val="${LINE}"/></a:solidFill><a:round/></a:ln></c:spPr>`
      + `<c:marker><c:symbol val="${many ? 'none' : 'circle'}"/>${many ? '' : `<c:size val="6"/><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="19050"><a:solidFill><a:srgbClr val="${LINE}"/></a:solidFill></a:ln></c:spPr>`}</c:marker>${cat}${val}<c:smooth val="0"/></c:ser><c:marker val="1"/><c:axId val="5001"/><c:axId val="5002"/></c:lineChart>`
    : `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/><c:ser><c:idx val="0"/><c:order val="0"/>${tx}<c:spPr><a:solidFill><a:srgbClr val="${COLOR}"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>${cat}${val}</c:ser><c:gapWidth val="${many ? 30 : 60}"/><c:axId val="5001"/><c:axId val="5002"/></c:barChart>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart>`
    + `<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="1400" b="1"/></a:pPr><a:r><a:rPr lang="it-IT" sz="1400" b="1"/><a:t>${xe(c.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>`
    + `<c:plotArea><c:layout/>${plot}`
    + `<c:catAx><c:axId val="5001"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:numFmt formatCode="${c.catNum ? 'dd/mm' : 'General'}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="5002"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>`
    + `<c:valAx><c:axId val="5002"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="D9D9D9"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="${xe(c.fmt)}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="5001"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx></c:plotArea>`
    + `<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;
}
function anchor(c, i) {
  const p = (t, [col, row]) => `<xdr:${t}><xdr:col>${col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${t}>`;
  return `<xdr:twoCellAnchor editAs="oneCell">${p('from', c.from)}${p('to', c.to)}<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="Grafico ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>`
    + `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId${i + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
}
function addCharts(XLSX, buf, charts) {
  const CFB = XLSX.CFB, z = CFB.read(buf, { type: 'buffer' });
  const get = p => { const e = CFB.find(z, p); return e ? Buffer.from(e.content).toString('utf8') : null; };
  const put = (p, s) => { const e = CFB.find(z, p); if (e) e.content = Buffer.from(s, 'utf8'); else CFB.utils.cfb_add(z, p, Buffer.from(s, 'utf8')); };
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  let types = get('/[Content_Types].xml'), chartNo = 0, drawNo = 0;
  for (const sheetNo of Object.keys(charts)) {
    const sp = `/xl/worksheets/sheet${sheetNo}.xml`, rp = `/xl/worksheets/_rels/sheet${sheetNo}.xml.rels`;
    let sx = get(sp); if (!sx) continue;
    const d = ++drawNo, list = charts[sheetNo], drels = [];
    list.forEach((c, i) => {
      const k = ++chartNo;
      put(`/xl/charts/chart${k}.xml`, chartXml(c));
      drels.push(`<Relationship Id="rId${i + 1}" Type="${REL}/chart" Target="../charts/chart${k}.xml"/>`);
      types = types.replace('</Types>', `<Override PartName="/xl/charts/chart${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/></Types>`);
    });
    put(`/xl/drawings/drawing${d}.xml`, `${HEAD}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${list.map(anchor).join('')}</xdr:wsDr>`);
    put(`/xl/drawings/_rels/drawing${d}.xml.rels`, `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${drels.join('')}</Relationships>`);
    types = types.replace('</Types>', `<Override PartName="/xl/drawings/drawing${d}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`);
    let rels = get(rp) || `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
    put(rp, rels.replace('</Relationships>', `<Relationship Id="rIdGrafico1" Type="${REL}/drawing" Target="../drawings/drawing${d}.xml"/></Relationships>`));
    if (!/xmlns:r=/.test(sx.slice(0, 600))) sx = sx.replace('<worksheet ', `<worksheet xmlns:r="${REL}" `);
    put(sp, sx.replace('</worksheet>', '<drawing r:id="rIdGrafico1"/></worksheet>'));
  }
  put('/[Content_Types].xml', types);
  return CFB.write(z, { type: 'buffer', fileType: 'zip', compression: true });
}
