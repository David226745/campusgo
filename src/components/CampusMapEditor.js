import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useCatalog } from '../context/CatalogContext';
import { useTheme } from '../context/ThemeContext';
import { AppButton, Card, Chip } from './UI';
import { CampusMap } from './CampusMapPicker';
import { mapMarkers } from '../utils/campusMap';
import { spacing } from '../theme';

export default function CampusMapEditor() {
  const { buildings, campusMap, saveCampusMap } = useCatalog();
  const { colors } = useTheme();
  const [draft, setDraft] = useState(null);
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const positions = draft ?? campusMap;
  const count = mapMarkers(buildings, positions).length;
  const save = async () => {
    setSaving(true);
    setMessage('');
    try {
      const error = await saveCampusMap(draft);
      if (error) setMessage(error);
      else { setDraft(null); setMessage('Campus map markers saved.'); }
    } catch {
      setMessage('Could not save the map. Please try again.');
    } finally { setSaving(false); }
  };
  return (
    <Card>
      <Text style={{ color: colors.muted, lineHeight: 20, marginBottom: spacing.md }}>
        Select a building, then tap its verified location on the image. Only place markers you can confirm. Swipe to see the whole campus.
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {buildings.map((building) => <Chip key={building.id} label={building.name} selected={selected === building.id} disabled={saving} onPress={() => setSelected(building.id)} />)}
      </View>
      <CampusMap buildings={buildings} positions={positions} value={selected} onChange={saving ? () => {} : setSelected}
        onPlace={selected && !saving ? (point) => { setDraft({ ...positions, [selected]: point }); setMessage(''); } : undefined} />
      <Text style={{ color: colors.muted, marginVertical: spacing.md }} accessibilityLiveRegion="polite">
        {count} of {buildings.length} buildings marked{selected ? ` · Tap to position Building ${selected}` : ''}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <AppButton title="Save markers" onPress={save} disabled={!draft} loading={saving} />
        <AppButton title="Discard changes" variant="outline" disabled={!draft || saving} onPress={() => { setDraft(null); setMessage(''); }} />
        <AppButton title="Remove marker" variant="outline" disabled={!positions?.[selected] || saving} onPress={() => {
          const next = { ...positions }; delete next[selected]; setDraft(next); setMessage('');
        }} />
      </View>
      {message ? <Text style={{ color: colors.text, marginTop: spacing.md }} accessibilityLiveRegion="polite">{message}</Text> : null}
    </Card>
  );
}
