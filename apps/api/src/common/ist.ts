// The shop's working day is an Indian calendar day, whatever timezone the
// server runs in. India has no daylight saving, so a fixed offset is exact.
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

// The Indian calendar day (YYYY-MM-DD) an instant falls on.
export function istDay(at: Date): string {
  return new Date(at.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

// The instants a range of Indian calendar days starts and ends at.
export function istRange(from: string, to: string): { gte: Date; lte: Date } {
  return { gte: new Date(`${from}T00:00:00.000+05:30`), lte: new Date(`${to}T23:59:59.999+05:30`) };
}
