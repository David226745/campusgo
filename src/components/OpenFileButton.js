import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { openPrintFile } from '../lib/printFiles';
import { useDialog } from '../context/DialogContext';
import { useStyles, useTheme } from '../context/ThemeContext';
import { radius } from '../theme';

// Small pill that opens an uploaded file with a private link (valid 10 minutes):
// the file of a printing job, or (opener = openLocationPhoto) the photo of a delivery place
export default function OpenFileButton({ path, label = 'Open file', icon = 'open-outline', opener = openPrintFile }) {
  const { colors } = useTheme();
  const styles = useStyles(makeStyles);
  const showDialog = useDialog();
  const [opening, setOpening] = useState(false);
  if (!path) return null;

  const onPress = async () => {
    setOpening(true);
    const err = await opener(path);
    setOpening(false);
    if (err) showDialog('Cannot open the file', err);
  };

  return (
    <TouchableOpacity onPress={onPress} disabled={opening} style={styles.pill} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={label}>
      {opening ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name={icon} size={14} color={colors.primary} />}
      <Text style={styles.text}>{label}</Text>
    </TouchableOpacity>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 5,
      marginTop: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      borderWidth: 1.5,
      borderColor: colors.primary,
    },
    text: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  });
