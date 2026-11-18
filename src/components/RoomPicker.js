import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCatalog } from '../context/CatalogContext';
import { useStyles, useTheme } from '../context/ThemeContext';
import { Chip } from './UI';
import { radius, spacing } from '../theme';

// Rooms of a building, floor by floor: building "D" -> [["D1.1", "D1.4", ...], ["D2.1", ...], ...]
// The room numbers come from Supabase (settings table, key "rooms").
export function roomsOf(buildingId, floors) {
  if (!buildingId) return [];
  return floors.map((floor) => floor.map((n) => `${buildingId}${n}`));
}

// A place without rooms (e.g. the Green Field) uses its own name as the room
export const hasRooms = (building) => !!building && building.has_rooms !== false;

// The room to set when a building is chosen: the place's name if it has no rooms, else none yet
export const defaultRoom = (building) => (building && !hasRooms(building) ? building.name : '');

// building: { id, name, has_rooms }
export function isValidRoom(building, room, floors) {
  if (!building) return false;
  if (!hasRooms(building)) return room === building.name;
  return roomsOf(building.id, floors).some((floor) => floor.includes(room));
}

/**
 * Room chips for the chosen building, one row per floor.
 * For a place without rooms (Green Field), a short note instead.
 * value: the selected room (e.g. "D1.1"); onChange(room)
 */
export default function RoomPicker({ buildingId, value, onChange, error }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { rooms, buildings } = useCatalog();
  const building = buildings.find((b) => b.id === buildingId);

  if (building && !hasRooms(building)) {
    return (
      <View style={styles.outdoor}>
        <Ionicons name="leaf" size={20} color={colors.success} />
        <Text style={styles.outdoorText}>
          No room needed: the courier meets you on the <Text style={{ fontWeight: '800' }}>{building.name}</Text>.
        </Text>
      </View>
    );
  }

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
    outdoor: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.successLight,
      borderRadius: radius.md,
      padding: spacing.md,
    },
    outdoorText: { flex: 1, color: colors.text, fontSize: 14, lineHeight: 20 },
  });
