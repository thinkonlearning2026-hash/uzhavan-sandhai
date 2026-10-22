// Which COM port and baud rate the weighing scale is on — local to this
// counter PC, persisted so you don't have to re-pick it every launch.
// 9600 is by far the most common default baud rate for cheap retail
// scales, so it's the starting guess; Settings lets you try others if a
// given scale doesn't talk at 9600.

export interface ScaleSettings {
  port: string | null;
  baudRate: number;
}

const KEY = 'pos.scaleSettings';

const DEFAULTS: ScaleSettings = {
  port: null,
  baudRate: 9600,
};

export function getScaleSettings(): ScaleSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULTS;
  }
}

export function saveScaleSettings(settings: ScaleSettings) {
  localStorage.setItem(KEY, JSON.stringify(settings));
}
