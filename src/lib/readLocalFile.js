import { Platform } from 'react-native';
import { File } from 'expo-file-system';

/**
 * The bytes of a file chosen with expo-image-picker or expo-document-picker, ready to upload.
 *   web:   the browser's File object (asset.file)
 *   phone: read from its local address with expo-file-system
 *          (fetch(uri).arrayBuffer() does not work for local files on phones: it gave
 *          14-byte "photos" instead of the real image)
 * Throws if the file is empty, so a broken upload is never saved silently.
 */
export async function readLocalFile(asset) {
  if (asset.file) return asset.file; // web
  const body = Platform.OS === 'web' ? await (await fetch(asset.uri)).arrayBuffer() : await new File(asset.uri).arrayBuffer();
  if (!body || body.byteLength === 0) throw new Error('The file is empty or could not be read.');
  return body;
}
