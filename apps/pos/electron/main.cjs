// Electron main process for the POS desktop app. Kept deliberately small:
// this just opens the existing POS web app (built by Vite) in its own
// window — no native integrations yet. If a receipt printer or cash
// drawer ever needs real OS-level access, that goes through preload.cjs
// as an exposed, narrow API — never by turning nodeIntegration on.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');

const DEV_SERVER_URL = 'http://localhost:5176';

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    title: 'Ulavan Santhai POS',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.once('ready-to-show', () => win.show());

  // A billing screen has no use for File/Edit/View menus — this is meant
  // to feel like dedicated till software, not a browser.
  win.setMenuBarVisibility(false);

  // Anything that tries to open a new window (e.g. a target="_blank" link)
  // opens in the system's real browser instead of a second app window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (app.isPackaged) {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  } else {
    win.loadURL(DEV_SERVER_URL);
    win.webContents.openDevTools({ mode: 'detach' });
  }
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
