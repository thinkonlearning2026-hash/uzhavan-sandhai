// Metro picks this file over TrackingMap.tsx when bundling for web. The
// real react-native-maps component has no web renderer, so importing it
// there would break the web build — this stub keeps that import out of the
// web bundle entirely. The order screen never actually renders this on web
// (it shows the text-only distance/ETA card instead), so returning null is
// enough; this exists purely so the module resolves.
export function TrackingMap() {
  return null;
}
