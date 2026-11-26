const { app, BrowserWindow, ipcMain, shell, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const XLSX = require('xlsx');

app.setName('Consumi di casa');

// Da dove scaricare gli aggiornamenti (repository pubblico su GitHub)
const UPDATE_BASE = 'https://raw.githubusercontent.com/matteocerchier2006-dotcom/consumi-di-casa/main/web/';
const SHELL_VERSION = require('./package.json').version;   // versione della parte fissa dell'app
const BUILTIN = path.join(__dirname, 'web');
const EMPTY = { prices: { luce: 0.3, gas: 1.2, acqua: 2 }, r: { luce: [], gas: [], acqua: [] } };

let folder, dataFile, excelFile, copiesDir, updDir, win, closing = false, lastInfo = {};
let active = { dir: BUILTIN, version: readJSON(path.join(BUILTIN, 'version.json'))?.version || SHELL_VERSION, updated: false };
let pendingUpdate = null, loadedOk = false;

function readJSON(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } }
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) > (y[i] || 0)) return true; if ((x[i] || 0) < (y[i] || 0)) return false; } return false; };
const pad = n => String(n).padStart(2, '0');
const stamp = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ore ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}`;
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');

function setupFolders() {
  folder = path.join(app.getPath('documents'), 'Consumi di casa');
  copiesDir = path.join(folder, 'Copie di sicurezza');
  dataFile = path.join(folder, 'dati.json');
  excelFile = path.join(folder, 'Consumi di casa.xlsx');
  updDir = path.join(app.getPath('userData'), 'aggiornamento');
  fs.mkdirSync(copiesDir, { recursive: true });
  // usa la versione scaricata da GitHub se è più nuova, completa e non segnata come difettosa
  const v = readJSON(path.join(updDir, 'version.json'));
  const bad = readJSON(path.join(app.getPath('userData'), 'versione-difettosa.json'));
  if (v && newer(v.version, active.version) && !(bad && bad.version === v.version) && !(v.minShell && newer(v.minShell, SHELL_VERSION))
      && (v.files || []).every(f => fs.existsSync(path.join(updDir, f)))) {
    active = { dir: updDir, version: v.version, updated: true, notes: v.notes || '' };
  }
}

function writeSafe(file, text) { const tmp = file + '.tmp'; fs.writeFileSync(tmp, text); fs.renameSync(tmp, file); }
function valid(o) { return o && typeof o === 'object' && o.r && o.prices && ['luce', 'gas', 'acqua'].every(k => Array.isArray(o.r[k])); }

function listCopies() {
  try { return fs.readdirSync(copiesDir).filter(f => f.endsWith('.json')).map(f => ({ file: f, t: fs.statSync(path.join(copiesDir, f)).mtimeMs })).sort((a, b) => b.t - a.t); }
  catch (e) { return []; }
}
function makeCopy(data, why) {
  const f = `Copia del ${stamp(new Date())}${why ? ' (' + why + ')' : ''}.json`;
  writeSafe(path.join(copiesDir, f), JSON.stringify(data, null, 1));
  return f;
}
function readData() {
  const o = readJSON(dataFile); if (valid(o)) return o;
  for (const c of listCopies().slice(0, 5)) { const x = readJSON(path.join(copiesDir, c.file)); if (valid(x)) return x; }
  return JSON.parse(JSON.stringify(EMPTY));
}

function excelWriter() {
  // prova prima la versione aggiornata, se si rompe usa quella dentro l'app
  for (const dir of active.dir === BUILTIN ? [BUILTIN] : [active.dir, BUILTIN]) {
    try { const p = path.join(dir, 'excel.js'); delete require.cache[require.resolve(p)]; return require(p); } catch (e) {}
  }
  return null;
}
function saveAll(data, why) {
  if (!valid(data)) throw new Error('dati non validi');
  writeSafe(dataFile, JSON.stringify(data, null, 1));
  let excelErr = null;
  try { excelWriter()(XLSX, fs, data, excelFile); }
  catch (e) {
    try { if (active.dir !== BUILTIN) { require(path.join(BUILTIN, 'excel.js'))(XLSX, fs, data, excelFile); } else throw e; }
    catch (e2) { excelErr = 'Il file Excel non si è aggiornato (forse è aperto in Excel). Chiudilo: si aggiornerà al prossimo salvataggio.'; }
  }
  if (why) makeCopy(data, why);
  lastInfo = { folder, savedAt: Date.now(), excelErr, copies: listCopies().length };
  return lastInfo;
}

// --- aggiornamenti da GitHub ---
async function getText(url) {
  const r = await fetch(url + '?t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}
async function checkUpdate(manual) {
  try {
    const v = JSON.parse((await getText(UPDATE_BASE + 'version.json')).toString('utf8'));
    if (!v.version || !Array.isArray(v.files) || !v.sha256) throw new Error('version.json non valido');
    if (!newer(v.version, active.version)) return { state: 'none', version: active.version };
    if (pendingUpdate === v.version) return { state: 'ready', version: v.version };
    if (v.minShell && newer(v.minShell, SHELL_VERSION)) return { state: 'reinstall', version: v.version };
    const bad = readJSON(path.join(app.getPath('userData'), 'versione-difettosa.json'));
    if (bad && bad.version === v.version) return { state: 'none', version: active.version };
    const tmp = updDir + '-nuovo';
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    for (const f of v.files) {
      if (!/^[\w.-]+$/.test(f)) throw new Error('nome file non valido');
      const buf = await getText(UPDATE_BASE + f);
      if (sha(buf) !== v.sha256[f]) throw new Error('file ' + f + ' non integro');
      fs.writeFileSync(path.join(tmp, f), buf);
    }
    fs.writeFileSync(path.join(tmp, 'version.json'), JSON.stringify(v, null, 1));
    try { makeCopy(readData(), 'prima dell\'aggiornamento ' + v.version); } catch (_) {}
    const old = updDir + '-vecchio';
    fs.rmSync(old, { recursive: true, force: true });
    if (fs.existsSync(updDir)) fs.renameSync(updDir, old);
    fs.renameSync(tmp, updDir);
    pendingUpdate = v.version;
    return { state: 'ready', version: v.version, notes: v.notes || '' };
  } catch (e) {
    return { state: 'error', message: manual ? 'Non riesco a controllare gli aggiornamenti. Controlla la connessione a internet.' : '' };
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 860, minWidth: 380, minHeight: 500,
    title: 'Consumi di casa', backgroundColor: '#f4f5f1',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  const load = dir => win.loadFile(path.join(dir, 'index.html'));
  load(active.dir);
  // se la versione aggiornata non parte entro 20 secondi, torna a quella sicura
  if (active.updated) setTimeout(() => {
    if (loadedOk || win.isDestroyed()) return;
    writeSafe(path.join(app.getPath('userData'), 'versione-difettosa.json'), JSON.stringify({ version: active.version }));
    active = { dir: BUILTIN, version: readJSON(path.join(BUILTIN, 'version.json'))?.version || SHELL_VERSION, updated: false };
    load(BUILTIN);
  }, 20000);
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.on('close', e => {
    if (closing) return;
    e.preventDefault();
    win.webContents.send('flush');
    setTimeout(() => { closing = true; if (!win.isDestroyed()) win.close(); }, 3000);
  });
  win.webContents.once('did-finish-load', () => {
    setTimeout(async () => { const r = await checkUpdate(false); if (r.state === 'ready' || r.state === 'reinstall') win.webContents.send('update', r); }, 4000);
  });
  setInterval(async () => { const r = await checkUpdate(false); if (!win.isDestroyed() && (r.state === 'ready' || r.state === 'reinstall')) win.webContents.send('update', r); }, 6 * 3600e3);
}

ipcMain.handle('load', () => {
  loadedOk = true;
  const data = readData();
  const today = stamp(new Date()).slice(0, 10);
  if (!listCopies().some(c => c.file.includes(today)) && Object.values(data.r).some(a => a.length)) makeCopy(data, 'apertura');
  lastInfo = { folder, savedAt: fs.existsSync(dataFile) ? fs.statSync(dataFile).mtimeMs : null, copies: listCopies().length };
  return { data, info: lastInfo, version: active.version, justUpdated: active.updated ? (readJSON(path.join(app.getPath('userData'), 'ultima-versione-vista.json'))?.version !== active.version ? { version: active.version, notes: active.notes } : null) : null };
});
ipcMain.handle('seen-version', () => { writeSafe(path.join(app.getPath('userData'), 'ultima-versione-vista.json'), JSON.stringify({ version: active.version })); });
ipcMain.handle('save', (e, data) => { try { return saveAll(data); } catch (err) { return { ...lastInfo, error: 'Salvataggio non riuscito: ' + err.message }; } });
ipcMain.on('flush-data', (e, data) => {
  try { if (valid(data)) saveAll(data, 'chiusura'); } catch (err) {}
  closing = true;
  if (win && !win.isDestroyed()) win.close();
});
ipcMain.handle('open-folder', () => shell.openPath(folder));
ipcMain.handle('open-excel', () => fs.existsSync(excelFile) ? shell.openPath(excelFile) : 'Il file Excel verrà creato al primo salvataggio.');
ipcMain.handle('copies', () => listCopies().slice(0, 30).map(c => ({ file: c.file, t: c.t })));
ipcMain.handle('restore', (e, file) => {
  const o = readJSON(path.join(copiesDir, path.basename(file)));
  if (!valid(o)) throw new Error('copia non valida');
  try { makeCopy(readData(), 'prima del ripristino'); } catch (_) {}
  return { data: o, info: saveAll(o) };
});
ipcMain.handle('import', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Scegli una copia dei dati', properties: ['openFile'], filters: [{ name: 'Copie dei consumi', extensions: ['json', 'html', 'htm'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  let t = fs.readFileSync(r.filePaths[0], 'utf8');
  const m = t.match(/<script type="application\/json" id="d">([\s\S]*?)<\/script>/);
  if (m) t = m[1];
  const o = JSON.parse(t);
  if (!valid(o)) throw new Error('Questo file non contiene dati dei consumi.');
  delete o.sample; delete o.t;
  try { makeCopy(readData(), 'prima di caricare una copia'); } catch (_) {}
  return { data: o, info: saveAll(o) };
});
ipcMain.handle('check-update', () => checkUpdate(true));
ipcMain.handle('restart', () => { app.relaunch(); win.close(); });

app.whenReady().then(() => {
  setupFolders();
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Consumi di casa', submenu: [{ role: 'about', label: 'Informazioni su Consumi di casa' }, { type: 'separator' }, { role: 'hide', label: 'Nascondi' }, { type: 'separator' }, { role: 'quit', label: 'Esci (salva da sola)' }] },
    { label: 'Modifica', submenu: [{ role: 'undo', label: 'Annulla' }, { role: 'redo', label: 'Ripeti' }, { type: 'separator' }, { role: 'cut', label: 'Taglia' }, { role: 'copy', label: 'Copia' }, { role: 'paste', label: 'Incolla' }, { role: 'selectAll', label: 'Seleziona tutto' }] },
    { label: 'Vista', submenu: [{ role: 'zoomIn', label: 'Ingrandisci testo' }, { role: 'zoomOut', label: 'Riduci testo' }, { role: 'resetZoom', label: 'Dimensione normale' }, { type: 'separator' }, { role: 'togglefullscreen', label: 'Schermo intero' }] },
    { label: 'Finestra', submenu: [{ role: 'minimize', label: 'Riduci nel Dock' }, { role: 'close', label: 'Chiudi' }] }
  ]));
  createWindow();
});
app.on('window-all-closed', () => app.quit());
