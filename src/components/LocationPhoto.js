import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { locationPhotoUrl } from '../lib/locationPhotos';
import { useStyles, useTheme } from '../context/ThemeContext';
import { radius, spacing } from '../theme';

/**
 * Photo of an "Other location" delivery place, shown inside the app:
 * a thumbnail on the order (ticket / tracking); tap it to see it full screen.
 * The photo is private: a link valid 10 minutes is asked from Supabase Storage.
 */
export default function LocationPhoto({ path, label = 'Photo of the place' }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const [url, setUrl] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);

  // Ask for the private link when the photo is shown (again if the path changes)
  useEffect(() => {
    if (!path) return undefined;
    let active = true;
    locationPhotoUrl(path)
      .then((u) => active && setUrl(u))
      .catch((e) => active && setError(e.message || 'The photo could not be loaded.'));
    return () => {
      active = false; // cleanup: ignore the answer if the order is no longer shown
    };
  }, [path]);

  if (!path) return null;

  return (
    <View style={styles.box}>
      <Text style={styles.label}>{label}</Text>
      {error ? (
        <View style={styles.errorBox}>
          <Ionicons name="image-outline" size={18} color={colors.muted} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : !url ? (
        <View style={[styles.thumb, styles.center]}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <TouchableOpacity onPress={() => setOpen(true)} activeOpacity={0.85} accessibilityRole="imagebutton" accessibilityLabel={`${label}. Tap to enlarge`}>
          <Image source={{ uri: url }} style={styles.thumb} resizeMode="cover" onError={() => setError('The photo could not be shown (it was not sent correctly).')} />
          <View style={styles.zoom}>
            <Ionicons name="expand" size={14} color="#FFFFFF" />
            <Text style={styles.zoomText}>Tap to enlarge</Text>
          </View>
        </TouchableOpacity>
      )}

      {/* full screen: tap anywhere or the X to close */}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <Pressable style={styles.full} onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Close the photo">
          {url ? <Image source={{ uri: url }} style={styles.fullImage} resizeMode="contain" accessibilityLabel={label} /> : null}
          <View style={styles.close}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    box: { marginTop: spacing.sm },
    label: { fontSize: 12, fontWeight: '700', color: colors.muted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
    thumb: { width: '100%', height: 170, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
    center: { alignItems: 'center', justifyContent: 'center' },
    zoom: {
      position: 'absolute',
      right: 8,
      bottom: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(0,0,0,0.55)',
      borderRadius: radius.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    zoomText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
    errorBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surfaceMuted, borderRadius: radius.md, padding: spacing.md },
    errorText: { flex: 1, color: colors.muted, fontSize: 13 },
    full: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
    fullImage: { width: '100%', height: '85%' },
    close: {
      position: 'absolute',
      top: 40,
      right: 20,
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: 'rgba(255,255,255,0.2)',
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
