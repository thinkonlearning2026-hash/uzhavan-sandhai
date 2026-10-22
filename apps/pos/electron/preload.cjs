// Runs in the renderer's isolated world before the page loads. Exposes a
// narrow, specific API via contextBridge -- never flip nodeIntegration on
// to get there.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pos', {
  // Sends the receipt straight to a printer with no dialog -- see the
  // matching handler in main.cjs for why this needs Electron. deviceName
  // is the one picked in Settings; omitted, prints to the OS default.
  printReceipt: (deviceName) => ipcRenderer.invoke('print-silently', { deviceName }),
  listPrinters: () => ipcRenderer.invoke('list-printers'),
});
