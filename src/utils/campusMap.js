// Coordinates are fractions of the original, uncropped campus image.
// Only campus-verified positions are published; never infer letters from a photo.
export const CAMPUS_MAP_ASPECT = 1568 / 461;

export function validMapPoint(point) {
  return !!point && Number.isFinite(point.x) && Number.isFinite(point.y) &&
    point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;
}

export function mapMarkers(buildings, positions) {
  return buildings.filter((building) => validMapPoint(positions?.[building.id]))
    .map((building) => ({ ...building, x: positions[building.id].x, y: positions[building.id].y }));
}

export function pointOnMap(x, y, width, height) {
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return null;
  return { x: Math.max(0, Math.min(1, x / width)), y: Math.max(0, Math.min(1, y / height)) };
}
