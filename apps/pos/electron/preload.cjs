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

  // Weighing scale -- connects to a COM port and streams live readings.
  listSerialPorts: () => ipcRenderer.invoke('list-serial-ports'),
  connectScale: (path, baudRate) => ipcRenderer.invoke('scale-connect', { path, baudRate }),
  disconnectScale: () => ipcRenderer.invoke('scale-disconnect'),
  onScaleWeight: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('scale-weight', listener);
    return () => ipcRenderer.removeListener('scale-weight', listener);
  },
  onScaleError: (callback) => {
    const listener = (_event, message) => callback(message);
    ipcRenderer.on('scale-error', listener);
    return () => ipcRenderer.removeListener('scale-error', listener);
  },
  onScaleRaw: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('scale-raw', listener);
    return () => ipcRenderer.removeListener('scale-raw', listener);
  },
  onScaleDisconnected: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('scale-disconnected', listener);
    return () => ipcRenderer.removeListener('scale-disconnected', listener);
  },
});
