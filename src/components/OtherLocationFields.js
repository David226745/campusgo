import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, FormInput } from './UI';
import { pickLocationPhoto } from '../lib/locationPhotos';
import { useDialog } from '../context/DialogContext';
import { useStyles, useTheme } from '../context/ThemeContext';
import { radius, spacing } from '../theme';

/**
 * "Other location": the student describes where they are (required) and can add a photo
 * of the place, taken with the camera or chosen from the gallery.
 * note / onNoteChange: the description; photo / onPhotoChange: the chosen image (or null)
 */
export default function OtherLocationFields({ note, onNoteChange, photo, onPhotoChange, error }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const showDialog = useDialog();

  const choose = async (source) => {
    const result = await pickLocationPhoto(source);
    if (result.error) showDialog('Photo', result.error);
    else if (result.asset) onPhotoChange(result.asset);
  };

  return (
    <View>
      <FormInput
        label="Where are you?"
        icon="navigate-outline"
        placeholder="e.g. Parking lot near the main gate, next to the blue car"
        value={note}
        onChangeText={onNoteChange}
        multiline
        maxLength={200}
        error={error}
      />
      <Text style={styles.label}>Photo of the place (optional)</Text>
      {photo ? (
        <View style={styles.previewBox}>
          <Image source={{ uri: photo.uri }} style={styles.preview} resizeMode="cover" accessibilityLabel="Photo of the delivery place" />
          <TouchableOpacity
            onPress={() => onPhotoChange(null)}
            style={styles.remove}
            accessibilityRole="button"
            accessibilityLabel="Remove the photo"
            hitSlop={8}
          >
            <Ionicons name="close" size={18} color={colors.danger} />
          </TouchableOpacity>
        </View>
      ) : (
        <Text style={styles.hint}>A photo helps the courier find you faster.</Text>
      )}
      <View style={styles.buttons}>
        <AppButton title={photo ? 'Retake' : 'Take photo'} icon="camera-outline" variant="outline" onPress={() => choose('camera')} style={styles.button} />
        <AppButton title="From gallery" icon="images-outline" variant="outline" onPress={() => choose('library')} style={styles.button} />
      </View>
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    label: { fontSize: 13, fontWeight: '700', color: colors.muted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
    hint: { fontSize: 13, color: colors.muted, marginBottom: spacing.sm },
    previewBox: { marginBottom: spacing.sm },
    preview: { width: '100%', height: 180, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
    remove: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttons: { flexDirection: 'row', gap: spacing.sm },
    button: { flex: 1, paddingHorizontal: spacing.md },
  });
