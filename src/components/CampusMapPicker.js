import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useCatalog } from '../context/CatalogContext';
import { useStyles } from '../context/ThemeContext';
import { radius, spacing } from '../theme';
import { CAMPUS_MAP_ASPECT, mapMarkers, pointOnMap } from '../utils/campusMap';
import { Chip } from './UI';

export function CampusMap({ buildings, positions, value, onChange, onPlace }) {
  const styles = useStyles(makeStyles);
  const [viewport, setViewport] = useState(0);
  const scroll = useRef(null);
  const width = Math.max(820, viewport);
  const height = width / CAMPUS_MAP_ASPECT;
  const markers = mapMarkers(buildings, positions);
  const selectedX = markers.find((marker) => marker.id === value)?.x;

  useEffect(() => {
    if (viewport && selectedX !== undefined) {
      scroll.current?.scrollTo({ x: Math.max(0, selectedX * width - viewport / 2), animated: true });
    }
  }, [selectedX, viewport, width]);

  return (
    <View style={styles.mapFrame} onLayout={(event) => setViewport(event.nativeEvent.layout.width)}>
      <ScrollView ref={scroll} horizontal style={{ height }} showsHorizontalScrollIndicator nestedScrollEnabled>
        <Pressable
          style={{ width, height, backgroundColor: '#FFFFFF' }}
          accessible={false}
          onPress={onPlace ? (event) => {
            const point = pointOnMap(event.nativeEvent.locationX, event.nativeEvent.locationY, width, height);
            if (point) onPlace(point);
          } : undefined}
        >
          <Image source={require('../../assets/ua/campus-map.png')} style={StyleSheet.absoluteFillObject} resizeMode="contain" pointerEvents="none" accessible={false} />
          {markers.map((building) => (
            <Pressable
              key={building.id}
              onPress={(event) => { event.stopPropagation(); onChange(building.id); }}
              accessibilityRole="radio"
              accessibilityLabel={`Select ${building.name}`}
              accessibilityState={{ selected: value === building.id }}
              style={[styles.pin, { left: building.x * width - 22, top: building.y * height - 22 }, value === building.id && styles.pinSelected]}
            >
              <Text style={[styles.pinText, value === building.id && styles.pinTextSelected]}>{building.id}</Text>
            </Pressable>
          ))}
        </Pressable>
      </ScrollView>
    </View>
  );
}

export default function CampusMapPicker({ value, onChange, error }) {
  const { buildings, campusMap } = useCatalog();
  const styles = useStyles(makeStyles);
  const markers = mapMarkers(buildings, campusMap);
  const selected = buildings.find((building) => building.id === value);
  return (
    <View>
      <Text style={styles.title}>Choose your delivery building</Text>
      <Text style={styles.hint}>{markers.length ? 'Swipe across the campus and tap a building marker. Then choose your room below.' : 'Choose your delivery building below, then choose a room.'}</Text>
      <CampusMap buildings={buildings} positions={campusMap} value={value} onChange={onChange} />
      <Text style={styles.credit}>Antonine University · Hadat–Baabda campus</Text>
      <View style={styles.chips}>
        {buildings.map((building) => (
          <Chip key={building.id} label={building.name} selected={value === building.id} onPress={() => onChange(building.id)} />
        ))}
      </View>
      {!buildings.length ? <Text style={styles.hint}>No delivery buildings are available yet.</Text> : null}
      {selected ? <Text style={styles.selection} accessibilityLiveRegion="polite">{selected.name} selected · Choose a room below</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  title: { color: colors.text, fontWeight: '800', fontSize: 15, marginBottom: spacing.xs },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 19, marginBottom: spacing.md },
  mapFrame: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  pin: { position: 'absolute', width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: '#0F4C8A', backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center' },
  pinSelected: { backgroundColor: '#0F4C8A', borderColor: '#FFFFFF', zIndex: 1 },
  pinText: { color: '#0F4C8A', fontSize: 18, fontWeight: '900' },
  pinTextSelected: { color: '#FFFFFF' },
  credit: { color: colors.muted, fontSize: 11, marginTop: spacing.xs, marginBottom: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  selection: { color: colors.text, fontSize: 13, fontWeight: '700', marginTop: spacing.xs },
  error: { color: colors.danger, fontSize: 13, fontWeight: '600', marginTop: spacing.sm },
});
