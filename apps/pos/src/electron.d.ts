// Only present when running inside the Electron desktop app (see
// electron/preload.cjs) -- undefined in a plain browser tab, where
// ReceiptPreview falls back to window.print().
interface Window {
  pos?: {
    printReceipt: () => Promise<{ success: boolean; reason: string }>;
  };
}
