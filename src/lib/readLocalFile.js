import { Platform } from 'react-native';
import { File } from 'expo-file-system';

/**
 * The bytes of a file chosen with expo-image-picker or expo-document-picker, ready to upload.
 *   web:   the browser's File object (asset.file)
 *   phone: tried in order, until one gives the real bytes
 *          1. expo-file-system:  new File(uri).arrayBuffer()
 *          2. React Native:      fetch(uri).blob() + FileReader (base64) -> bytes
 *          (a plain fetch(uri).arrayBuffer() gave 14-byte files on phones)
 * Throws with the real reason if the file cannot be read or is empty,
 * so a broken upload is never saved silently.
 */
export async function readLocalFile(asset) {
  if (asset.file) return asset.file; // web: the browser's File
  if (Platform.OS === 'web') return nonEmpty(await (await fetch(asset.uri)).arrayBuffer());

  const reasons = [];
  try {
    return nonEmpty(await new File(asset.uri).arrayBuffer());
  } catch (e) {
    reasons.push(`file system: ${e?.message || e}`);
  }
  try {
    return nonEmpty(await readWithFileReader(asset.uri));
  } catch (e) {
    reasons.push(`file reader: ${e?.message || e}`);
  }
  throw new Error(`The file could not be read on this phone (${reasons.join('; ')}).`);
}

function nonEmpty(buffer) {
  if (!buffer || buffer.byteLength === 0) throw new Error('the file is empty');
  return buffer;
}

// fetch the local file as a Blob, read it as a data URL (base64), then decode it into bytes
async function readWithFileReader(uri) {
  const blob = await (await fetch(uri)).blob();
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('read failed'));
    reader.readAsDataURL(blob);
  });
  const base64 = String(dataUrl).split(',')[1] || '';
  const binary = global.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}
