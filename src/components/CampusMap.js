import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useCatalog } from '../context/CatalogContext';
import { useStyles, useTheme } from '../context/ThemeContext';
import { radius } from '../theme';

// Photo of the campus model with the building labels (1584 × 1358 pixels)
const MAP = require('../../assets/campus-map.webp');
const MAP_RATIO = 1584 / 1358;

/**
 * Tap areas on the map, in % of the image (left, top, width, height), and the point
 * where the check mark is drawn when the building is selected.
 * Listed from back to front: a later area wins where two areas overlap.
 * Only the buildings that exist in the catalog can be tapped.
 */
const AREAS = [
  { id: 'GF', left: 40.5, top: 37, width: 58, height: 38, pin: [71.5, 54.5] }, // the sports field
  { id: 'H', left: 31, top: 81.5, width: 69, height: 18.5, pin: [46.7, 95] },
  { id: 'A', left: 12.5, top: 36, width: 26, height: 29, pin: [28.1, 47.9] },
  { id: 'G', left: 12.3, top: 5, width: 21, height: 20, pin: [23, 12.9] },
  { id: 'K', left: 35.5, top: 8.5, width: 30, height: 21, pin: [49, 17.7] }, // main building with the dome
  { id: 'D', left: 67, top: 22, width: 22.5, height: 10, pin: [80.8, 25.8] },
  { id: 'C', left: 70.5, top: 10, width: 12, height: 12, pin: [76.1, 17.8] },
  { id: 'B', left: 28.5, top: 28, width: 26, height: 13.5, pin: [40.4, 31.8] },
];

/**
 * Campus map: tap a building to choose it.
 * value: selected building id; onChange(buildingId)
 */
export default function CampusMap({ value, onChange }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const { buildings } = useCatalog();
  const areas = AREAS.filter((a) => buildings.some((b) => b.id === a.id));
  const selected = buildings.find((b) => b.id === value);

  return (
    <View>
      <View style={styles.map}>
        {/* explicit 100% size: otherwise the web version keeps the photo's own size (1584 px) */}
        <Image source={MAP} style={styles.image} resizeMode="cover" accessibilityLabel="Map of the Antonine University campus" />
        {areas.map((a) => {
          const b = buildings.find((x) => x.id === a.id);
          const isSelected = value === a.id;
          return (
            <Pressable
              key={a.id}
              onPress={() => onChange(a.id)}
              style={({ pressed }) => [
                styles.area,
                { left: `${a.left}%`, top: `${a.top}%`, width: `${a.width}%`, height: `${a.height}%` },
                pressed && styles.areaPressed,
                isSelected && styles.areaSelected,
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${b.name}, ${b.description}`}
            />
          );
        })}
        {/* check mark on the selected building */}
        {areas
          .filter((a) => a.id === value)
          .map((a) => (
            <View key="pin" pointerEvents="none" style={[styles.pin, { left: `${a.pin[0]}%`, top: `${a.pin[1]}%` }]}>
              <Ionicons name="checkmark" size={16} color={colors.onPrimary} />
            </View>
          ))}
      </View>
      <Text style={styles.caption}>
        {selected ? (
          <>
            Selected: <Text style={styles.captionStrong}>{selected.name}</Text> · {selected.description}
          </>
        ) : (
          'Tap a building on the map, or choose it below.'
        )}
      </Text>
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    map: { width: '100%', aspectRatio: MAP_RATIO, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceMuted },
    image: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
    area: { position: 'absolute', borderRadius: radius.sm, borderWidth: 2, borderColor: 'transparent' },
    areaPressed: { backgroundColor: 'rgba(255,255,255,0.18)' },
    areaSelected: { borderColor: '#FFFFFF', backgroundColor: 'rgba(15,92,168,0.28)' },
    pin: {
      position: 'absolute',
      width: 28,
      height: 28,
      marginLeft: -14,
      marginTop: -14,
      borderRadius: 14,
      backgroundColor: colors.primary,
      borderWidth: 2,
      borderColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    caption: { fontSize: 13, color: colors.muted, marginTop: 8, marginBottom: 4 },
    captionStrong: { fontWeight: '800', color: colors.text },
  });
