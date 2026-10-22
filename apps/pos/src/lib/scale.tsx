import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getScaleSettings, saveScaleSettings, type ScaleSettings } from './scaleSettings';

interface ScaleContextValue {
  available: boolean; // false in a plain browser tab (no window.pos)
  connected: boolean;
  connecting: boolean;
  error: string | null;
  weightKg: number | null;
  stable: boolean;
  settings: ScaleSettings;
  ports: { path: string; manufacturer: string | null; friendlyName: string }[];
  rawLog: string[]; // last few raw chunks received, for troubleshooting an unrecognized protocol
  refreshPorts: () => void;
  connect: (port: string, baudRate: number) => Promise<void>;
  disconnect: () => void;
}

const RAW_LOG_LIMIT = 20;

const ScaleContext = createContext<ScaleContextValue | null>(null);

export function ScaleProvider({ children }: { children: ReactNode }) {
  const available = !!window.pos?.connectScale;
  const [settings, setSettings] = useState(getScaleSettings);
  const [ports, setPorts] = useState<ScaleContextValue['ports']>([]);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [weightKg, setWeightKg] = useState<number | null>(null);
  const [stable, setStable] = useState(true);
  const [rawLog, setRawLog] = useState<string[]>([]);
  const didAutoConnect = useRef(false);

  function refreshPorts() {
    if (!window.pos?.listSerialPorts) return;
    window.pos.listSerialPorts().then(setPorts).catch(() => {});
  }

  async function connect(port: string, baudRate: number) {
    if (!window.pos?.connectScale) return;
    setConnecting(true);
    setError(null);
    try {
      const result = await window.pos.connectScale(port, baudRate);
      if (result.success) {
        setConnected(true);
        const next = { port, baudRate };
        setSettings(next);
        saveScaleSettings(next);
      } else {
        setError(result.error || 'Could not connect to the scale.');
        setConnected(false);
      }
    } finally {
      setConnecting(false);
    }
  }

  function disconnect() {
    window.pos?.disconnectScale();
    setConnected(false);
    setWeightKg(null);
    setRawLog([]);
  }

  useEffect(() => {
    if (!available) return;
    refreshPorts();

    const offWeight = window.pos!.onScaleWeight(({ kg, stable: isStable }) => {
      setWeightKg(kg);
      setStable(isStable);
      setConnected(true);
    });
    const offError = window.pos!.onScaleError((message) => setError(message));
    const offDisconnected = window.pos!.onScaleDisconnected(() => setConnected(false));
    const offRaw = window.pos!.onScaleRaw(({ text, hex }) => {
      setRawLog((prev) => [...prev, `text: ${JSON.stringify(text)}  hex: ${hex}`].slice(-RAW_LOG_LIMIT));
    });

    // Auto-reconnect to whichever port was last used, once per app launch —
    // saves the cashier from re-picking it from Settings every morning.
    if (!didAutoConnect.current && settings.port) {
      didAutoConnect.current = true;
      connect(settings.port, settings.baudRate);
    }

    return () => {
      offWeight();
      offError();
      offDisconnected();
      offRaw();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [available]);

  const value = useMemo<ScaleContextValue>(
    () => ({
      available,
      connected,
      connecting,
      error,
      weightKg,
      stable,
      settings,
      ports,
      rawLog,
      refreshPorts,
      connect,
      disconnect,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [available, connected, connecting, error, weightKg, stable, settings, ports, rawLog],
  );

  return <ScaleContext.Provider value={value}>{children}</ScaleContext.Provider>;
}

export function useScale(): ScaleContextValue {
  const ctx = useContext(ScaleContext);
  if (!ctx) throw new Error('useScale must be used within a ScaleProvider');
  return ctx;
}
