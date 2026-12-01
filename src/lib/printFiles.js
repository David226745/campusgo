import { Linking, Platform } from 'react-native';
import { errorMessage, supabase } from './supabase';
import { readLocalFile } from './readLocalFile';

// Files to print, kept in the private Supabase Storage bucket "print-files"
// (see supabase/migrations/20261119_print_files.sql).
// Each student uploads into a folder named after their account id.

const BUCKET = 'print-files';

// Sanitizes filenames for Storage keys ("Lab report.pdf" → "Lab_report.pdf"); used by uploadPrintFile for PrintingScreen.
export function safeFileName(name = 'document') {
  const clean = name
    .normalize('NFKD')
    .replace(/[^\w.-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._]+/, '');
  return (clean || 'document').slice(-80);
}

// Uploads a document-picker file to the print-files bucket; used by PrintingScreen. Returns { path } or { error }.
export async function uploadPrintFile(userId, file) {
  try {
    // web: the File object itself; phone: the file's bytes (read with expo-file-system)
    const type = printMimeType(file);
    let body = await readLocalFile(file);
    // a browser File keeps its own type (sometimes empty) whatever contentType says:
    // give it the right type, or the server refuses it as "not printable"
    if (typeof Blob !== 'undefined' && body instanceof Blob && body.type !== type) body = new Blob([body], { type });
    const path = `${userId}/${Date.now()}-${safeFileName(file.name)}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, body, {
      contentType: type,
      upsert: false,
    });
    if (error) return { error: uploadError(error) };
    return { path };
  } catch (e) {
    return { error: uploadError(e) };
  }
}

// Type of the file for the server (which only accepts printable types). Some phones give no
// type, or a generic one, for a picked file: then it is found from the file extension.
const TYPES_BY_EXTENSION = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  heic: 'image/heic',
};
export function printMimeType(file) {
  const given = (file.mimeType || '').toLowerCase();
  if (given && given !== 'application/octet-stream' && Object.values(TYPES_BY_EXTENSION).includes(given)) return given;
  const ext = String(file.name || '').split('.').pop().toLowerCase();
  return TYPES_BY_EXTENSION[ext] || given || 'application/octet-stream';
}

function uploadError(e) {
  const text = errorMessage(e) || '';
  if (/mime|type.*not supported/i.test(text)) return 'This type of file cannot be printed. Choose a PDF, Word, PowerPoint or image file.';
  if (/size|too large|exceed/i.test(text)) return 'This file is too big. The maximum is 25 MB.';
  return `The file could not be uploaded. ${text}`.trim();
}

// Opens a print file via a 10-min private signed URL; used by OpenFileButton on order tickets. Returns error message or null.
export async function openPrintFile(path) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600);
  if (error) return errorMessage(error);
  if (Platform.OS === 'web') window.open(data.signedUrl, '_blank', 'noopener');
  else await Linking.openURL(data.signedUrl);
  return null;
}

// Deletes unused print files from Storage (e.g. printing job removed from cart); used by AppContext.
export async function deletePrintFiles(paths) {
  const list = paths.filter(Boolean);
  if (!list.length) return;
  const { error } = await supabase.storage.from(BUCKET).remove(list);
  if (error) console.warn('Could not delete print files:', errorMessage(error));
}
