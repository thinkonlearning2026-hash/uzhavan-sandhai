// Printer/scanner preferences are local to this counter PC, not the
// server (every POS install can have a different printer) — persisted
// to this PC's localStorage so they survive a refresh, and read from
// both the Settings screen and ReceiptPreview without plumbing props
// through everything in between.

export interface PrinterSettings {
  printerName: string | null; // null = OS default printer
  paperWidth: '80mm' | '58mm';
  autoPrint: boolean;
  openDrawer: boolean;
}

const KEY = 'pos.printerSettings';

const DEFAULTS: PrinterSettings = {
  printerName: null,
  paperWidth: '80mm',
  autoPrint: true,
  openDrawer: true,
};

export function getPrinterSettings(): PrinterSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULTS;
  }
}

export function savePrinterSettings(settings: PrinterSettings) {
  localStorage.setItem(KEY, JSON.stringify(settings));
}
