// Runs in the renderer's isolated world before the page loads. Empty for
// now — the POS app talks to the backend over plain HTTP, nothing native
// is needed yet. If that changes (a receipt printer, a cash drawer kick,
// reading a barcode scanner as a raw HID device), expose a narrow,
// specific API here via contextBridge — never flip nodeIntegration on to
// get there.
