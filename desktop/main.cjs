// Windows/Linux/macOS shell: shows the offline app from the "app" folder in its own window.
const { app, BrowserWindow, protocol, net, session, shell, Menu } = require('electron');
const path = require('node:path'); const fs = require('node:fs'); const { pathToFileURL } = require('node:url');
const ROOT = path.join(__dirname, '..', 'app'), ORIGIN = 'app://deutschweg';
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
for (const s of ['disable-component-update', 'disable-background-networking', 'disable-domain-reliability']) app.commandLine.appendSwitch(s);
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND'); // the app never goes online
if (!app.requestSingleInstanceLock()) app.quit();
let win = null;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function open() {
  let b = { width: 1180, height: 820 }; try { b = { ...b, ...JSON.parse(fs.readFileSync(stateFile(), 'utf8')) }; } catch { /* first start */ }
  win = new BrowserWindow({ width: b.width, height: b.height, minWidth: 360, minHeight: 560, title: 'Deutschweg', backgroundColor: '#EEF1F3', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
  if (b.max) win.maximize();
  win.on('close', () => { try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), x: undefined, y: undefined, max: win.isMaximized() })); } catch { /* not important */ } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN)) e.preventDefault(); });
  win.loadURL(ORIGIN + '/index.html');
}
app.whenReady().then(() => {
  protocol.handle('app', req => { const p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname))); if (p !== ROOT && !p.startsWith(ROOT + path.sep)) return new Response('', { status: 403 }); if (!fs.existsSync(p)) return new Response('', { status: 404 }); return net.fetch(pathToFileURL(p).toString()); });
  const mine = wc => !!wc && wc.getURL().startsWith(ORIGIN); // the microphone, for "record myself", and copying text; nothing else
  session.defaultSession.setPermissionRequestHandler((wc, p, cb, d) => cb(mine(wc) && (p === 'clipboard-sanitized-write' || (p === 'media' && (d.mediaTypes || []).every(t => t === 'audio')))));
  session.defaultSession.setPermissionCheckHandler((wc, p, o, d) => mine(wc) && (p === 'clipboard-sanitized-write' || (p === 'media' && d.mediaType !== 'video')));
  session.defaultSession.setSpellCheckerLanguages([]); session.defaultSession.setSpellCheckerEnabled(false); // would fetch dictionaries
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'fileMenu' }, { role: 'editMenu' }, { label: 'View', submenu: [{ role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }, { role: 'togglefullscreen' }] }]));
  open(); app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) open(); });
});
app.on('window-all-closed', () => app.quit());
