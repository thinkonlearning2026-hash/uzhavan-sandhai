// Electron main process for the POS desktop app. Kept deliberately small:
// this just opens the existing POS web app (built by Vite) in its own
// window — no native integrations yet. If a receipt printer or cash
// drawer ever needs real OS-level access, that goes through preload.cjs
// as an exposed, narrow API — never by turning nodeIntegration on.
const { app, BrowserWindow, Menu, shell, ipcMain } = require('electron');
const path = require('node:path');
const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');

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

// --- Weighing scale ---------------------------------------------------
// Cheap retail scales (the ones sold with a USB cable, usually via a
// CH340/FTDI/PL2303 USB-to-serial chip) continuously dump ASCII lines
// down the wire at a fixed baud rate. Framing varies a lot between
// brands/models — some send "ST,GS,+   0.540kg", some just a bare
// number like "000.240" with no unit at all (confirmed against a real
// unit: that one's already in kg). Tried in order: an explicit "kg",
// an explicit "g" (converted to kg), then a bare number assumed to
// already be kg, which is what that bare-number protocol sends.
function parseScaleWeightKg(line) {
  const trimmed = line.trim();

  let m = /([+-]?[\d\s]*\d\.\d+)\s*kg\b/i.exec(trimmed);
  if (m) return parseFloat(m[1].replace(/\s/g, ''));

  m = /([+-]?[\d\s]*\d+(?:\.\d+)?)\s*g\b/i.exec(trimmed);
  if (m) return parseFloat(m[1].replace(/\s/g, '')) / 1000;

  m = /^[+-]?\d+(?:\.\d+)?$/.exec(trimmed);
  if (m) return parseFloat(trimmed);

  return null;
}

let scalePort = null;

ipcMain.handle('list-serial-ports', async () => {
  const ports = await SerialPort.list();
  return ports.map((p) => ({
    path: p.path,
    manufacturer: p.manufacturer || null,
    // PortInfo has no human-readable name field — manufacturer is the
    // closest thing Windows reliably reports for a USB-serial adapter.
    friendlyName: p.manufacturer || p.path,
  }));
});

ipcMain.handle('scale-connect', (event, { path: portPath, baudRate }) => {
  const win = BrowserWindow.fromWebContents(event.sender);

  if (scalePort) {
    scalePort.close();
    scalePort = null;
  }

  return new Promise((resolve) => {
    const port = new SerialPort({ path: portPath, baudRate: baudRate || 9600 }, (err) => {
      if (err) {
        resolve({ success: false, error: err.message });
        return;
      }
      scalePort = port;
      resolve({ success: true });
    });

    // Raw bytes, independent of the line parser below — shown in Settings
    // so a scale whose protocol doesn't match our guesses is still
    // diagnosable instead of just silently not working.
    port.on('data', (buffer) => {
      win?.webContents.send('scale-raw', {
        text: buffer.toString('latin1'),
        hex: buffer.toString('hex').match(/../g)?.join(' ') ?? '',
      });
    });

    // Scales end their lines with \r\n, \r, \n, or nothing at all, so we
    // split on any of them, and if a chunk sits there unterminated for a
    // moment we try to parse it anyway.
    const emit = (line) => {
      const kg = parseScaleWeightKg(line);
      if (kg === null) return false;
      const stable = !/\bUS\b/.test(line); // "US" = unstable, on scales that send it
      win?.webContents.send('scale-weight', { kg: Math.abs(kg), stable });
      return true;
    };
    let pending = '';
    let flushTimer = null;
    port.on('data', (buffer) => {
      pending += buffer.toString('latin1');
      const parts = pending.split(/\r\n|\r|\n/);
      pending = parts.pop() ?? '';
      parts.forEach((line) => line.trim() && emit(line));
      if (pending.length > 256) pending = '';
      clearTimeout(flushTimer);
      if (pending.trim()) {
        flushTimer = setTimeout(() => {
          if (emit(pending)) pending = '';
        }, 120);
      }
    });

    port.on('error', (err) => {
      win?.webContents.send('scale-error', err.message);
    });

    port.on('close', () => {
      if (scalePort === port) scalePort = null;
      win?.webContents.send('scale-disconnected');
    });
  });
});

ipcMain.handle('scale-disconnect', () => {
  if (scalePort) {
    scalePort.close();
    scalePort = null;
  }
  return { success: true };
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

// Release the COM port on quit — otherwise it can stay locked until the
// OS notices the process is gone, blocking the next launch from opening it.
app.on('before-quit', () => {
  if (scalePort) scalePort.close();
});
