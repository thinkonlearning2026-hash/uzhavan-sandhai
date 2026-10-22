// Only present when running inside the Electron desktop app (see
// electron/preload.cjs) -- undefined in a plain browser tab, where
// ReceiptPreview falls back to window.print().
interface Window {
  pos?: {
    printReceipt: (deviceName?: string) => Promise<{ success: boolean; reason: string }>;
    listPrinters: () => Promise<{ name: string; displayName: string; isDefault: boolean }[]>;

    listSerialPorts: () => Promise<{ path: string; manufacturer: string | null; friendlyName: string }[]>;
    connectScale: (path: string, baudRate: number) => Promise<{ success: boolean; error?: string }>;
    disconnectScale: () => Promise<{ success: boolean }>;
    onScaleWeight: (callback: (data: { kg: number; stable: boolean }) => void) => () => void;
    onScaleError: (callback: (message: string) => void) => () => void;
    onScaleRaw: (callback: (data: { text: string; hex: string }) => void) => () => void;
    onScaleDisconnected: (callback: () => void) => () => void;
  };
}
