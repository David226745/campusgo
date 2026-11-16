import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapMarkers, pointOnMap } from '../src/utils/campusMap.js';

test('published markers exclude unknown buildings and unverified or corrupt positions', () => {
  const buildings = [{ id: 'A', name: 'Building A' }, { id: 'B' }, { id: 'C' }, { id: 'D' }];
  const positions = { A: { x: 0.25, y: 0.7, id: 'WRONG', name: 'WRONG' }, B: { x: 1.2, y: 0.3 }, C: { x: '0.5', y: 0.2 }, D: null, Z: { x: 0.5, y: 0.5 } };
  assert.deepEqual(mapMarkers(buildings, positions), [{ id: 'A', name: 'Building A', x: 0.25, y: 0.7 }]);
  assert.deepEqual(mapMarkers(buildings, null), []);
});

test('map calibration stays aligned when displayed at different sizes', () => {
  assert.deepEqual(pointOnMap(205, 60, 820, 240), pointOnMap(410, 120, 1640, 480));
  assert.deepEqual(pointOnMap(-3, 500, 820, 240), { x: 0, y: 1 });
  assert.equal(pointOnMap(10, 10, 0, 240), null);
  assert.equal(pointOnMap(NaN, 10, 820, 240), null);
});
