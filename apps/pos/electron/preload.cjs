// Runs in the renderer's isolated world before the page loads. Exposes a
// narrow, specific API via contextBridge -- never flip nodeIntegration on
// to get there.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pos', {
  // Sends the receipt straight to the default printer with no dialog --
  // see the matching handler in main.cjs for why this needs Electron.
  printReceipt: () => ipcRenderer.invoke('print-silently'),
});
