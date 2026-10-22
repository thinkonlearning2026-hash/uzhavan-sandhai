// Only present when running inside the Electron desktop app (see
// electron/preload.cjs) -- undefined in a plain browser tab, where
// ReceiptPreview falls back to window.print().
interface Window {
  pos?: {
    printReceipt: (deviceName?: string) => Promise<{ success: boolean; reason: string }>;
    listPrinters: () => Promise<{ name: string; displayName: string; isDefault: boolean }[]>;
  };
}
