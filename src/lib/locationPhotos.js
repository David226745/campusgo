import { Linking, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { errorMessage, supabase } from './supabase';
import { readLocalFile } from './readLocalFile';

// Photo of the delivery place for "Other location" orders, in the private bucket
// "location-photos" (see supabase/migrations/20261127_other_location.sql).
// The student uploads into a folder named after their account id; store teams,
// couriers and admins can open it.

const BUCKET = 'location-photos';

// Takes/picks a delivery-place photo (camera or gallery); used by OtherLocationFields at checkout.
export async function pickLocationPhoto(source) {
  try {
    if (source === 'camera') {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) return { error: 'CampusGo needs the camera to take the photo. Allow it in the phone settings, or choose a photo from the gallery.' };
    }
    const options = { mediaTypes: ['images'], quality: 0.6, allowsEditing: false };
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets?.length) return { canceled: true };
    return { asset: result.assets[0] };
  } catch (e) {
    return { error: errorMessage(e) || 'Could not open the camera.' };
  }
}

// Uploads the "Other location" photo to Storage; used by CheckoutScreen. Returns { path } or { error }.
export async function uploadLocationPhoto(userId, asset) {
  try {
    const type = asset.mimeType || 'image/jpeg';
    const ext = type.split('/')[1] === 'png' ? 'png' : type.split('/')[1] === 'webp' ? 'webp' : 'jpg';
    // web: the File object; phone: the photo's bytes (read with expo-file-system)
    let body = await readLocalFile(asset);
    // same as for print files: make sure a browser File carries the image type
    if (typeof Blob !== 'undefined' && body instanceof Blob && body.type !== type) body = new Blob([body], { type });
    const path = `${userId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, body, { contentType: type, upsert: false });
    if (error) return { error: `The photo could not be sent. ${errorMessage(error)}` };
    return { path };
  } catch (e) {
    return { error: `The photo could not be sent. ${errorMessage(e)}` };
  }
}

// Returns a 10-min private signed URL for a location photo; used by openLocationPhoto (orders/tracking).
export async function locationPhotoUrl(path) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600);
  if (error) throw new Error(errorMessage(error));
  return data.signedUrl;
}

// Opens the location photo in the browser/viewer; used by OrderTicket and OrderTrackingScreen. Returns error or null.
export async function openLocationPhoto(path) {
  try {
    const url = await locationPhotoUrl(path);
    if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
    else await Linking.openURL(url);
    return null;
  } catch (e) {
    return e.message;
  }
}
