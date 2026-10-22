// Electron main process for the POS desktop app. Kept deliberately small:
// this just opens the existing POS web app (built by Vite) in its own
// window — no native integrations yet. If a receipt printer or cash
// drawer ever needs real OS-level access, that goes through preload.cjs
// as an exposed, narrow API — never by turning nodeIntegration on.
const { app, BrowserWindow, Menu, shell, ipcMain } = require('electron');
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

  // The hidden menu bar normally carries the Ctrl+Shift+I/F12 devtools
  // accelerator — wire it up directly so it still works without that menu.
  win.webContents.on('before-input-event', (_event, input) => {
    const toggle =
      input.key === 'F12' || (input.control && input.shift && input.key.toUpperCase() === 'I');
    if (toggle) win.webContents.toggleDevTools();
  });

  if (app.isPackaged) {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  } else {
    win.loadURL(DEV_SERVER_URL);
    // Press Ctrl+Shift+I to open this manually if something needs
    // debugging — auto-opening it on every launch just looks like the
    // app is broken to anyone not expecting a code panel.
  }
}

// Prints the receipt with no dialog and no "properties" box — a cashier
// can't stop to pick settings on every single sale. window.print() in
// the browser can't do this (it always shows the picker); this is the
// one thing that genuinely needs Electron rather than just being a
// wrapped web page. `deviceName` targets a specific printer (from the
// Settings screen's picker, via listPrinters below); omitted, Electron
// falls back to the OS default printer.
ipcMain.handle('print-silently', (event, options) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  return new Promise((resolve) => {
    win.webContents.print(
      { silent: true, printBackground: true, deviceName: options?.deviceName || undefined },
      (success, reason) => {
        resolve({ success, reason });
      },
    );
  });
});

// Lists installed printers so Settings can offer a picker instead of
// silently relying on whatever the OS happens to have set as default.
ipcMain.handle('list-printers', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const printers = await win.webContents.getPrintersAsync();
  return printers.map((p) => ({ name: p.name, displayName: p.displayName, isDefault: p.isDefault }));
});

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
