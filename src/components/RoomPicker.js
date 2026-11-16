import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useCatalog } from '../context/CatalogContext';
import { useStyles } from '../context/ThemeContext';
import { Chip } from './UI';
import { spacing } from '../theme';

// Rooms of a building, floor by floor: building "D" -> [["D1.1", "D1.4", ...], ["D2.1", ...], ...]
// The room numbers come from Supabase (settings table, key "rooms").
export function roomsOf(buildingId, floors) {
  if (!buildingId) return [];
  return floors.map((floor) => floor.map((n) => `${buildingId}${n}`));
}

export function isValidRoom(buildingId, room, floors) {
  return roomsOf(buildingId, floors).some((floor) => floor.includes(room));
}

/**
 * Room chips for the chosen building, one row per floor.
 * value: the selected room (e.g. "D1.1"); onChange(room)
 */
export default function RoomPicker({ buildingId, value, onChange, error }) {
  const styles = useStyles(makeStyles);
  const { rooms } = useCatalog();
  const floors = roomsOf(buildingId, rooms);

  return (
    <View>
      <Text style={styles.label}>Room</Text>
      {!buildingId ? (
        <Text style={styles.hint}>Choose a building first.</Text>
      ) : (
        floors.map((floor, i) => (
          <View key={i} style={styles.floor}>
            <Text style={styles.floorName}>Floor {i + 1}</Text>
            <View style={styles.chips}>
              {floor.map((room) => (
                <Chip key={room} label={room} selected={value === room} onPress={() => onChange(room)} />
              ))}
            </View>
          </View>
        ))
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    label: { fontSize: 13, fontWeight: '700', color: colors.muted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
    hint: { fontSize: 13, color: colors.muted, marginBottom: spacing.sm },
    floor: { marginBottom: 2 },
    floorName: { fontSize: 12, fontWeight: '700', color: colors.muted, marginBottom: 6 },
    chips: { flexDirection: 'row', flexWrap: 'wrap' },
    error: { color: colors.danger, fontSize: 13, marginTop: 2, fontWeight: '600' },
  });
