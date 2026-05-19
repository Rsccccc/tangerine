/**
 * Picks an image from the library, compresses it, and returns a base64 data URI.
 * The image is resized to max 900px wide and compressed at 75% quality.
 * Resulting string is stored directly in Supabase (image_url column).
 */
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Alert } from 'react-native';

export async function pickAndEncodeImage(): Promise<string | null> {
  // Request permission
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('Permission required', 'Please allow photo access to upload images.');
    return null;
  }

  // Open picker
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [4, 3],
    quality: 1, // pick at full quality; we compress below
  });

  if (result.canceled || !result.assets?.[0]) return null;

  const uri = result.assets[0].uri;

  // Compress + resize to max 900px wide
  const manipulated = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 900 } }],
    { compress: 0.75, format: ImageManipulator.SaveFormat.JPEG, base64: true }
  );

  if (!manipulated.base64) {
    Alert.alert('Error', 'Could not encode image.');
    return null;
  }

  return `data:image/jpeg;base64,${manipulated.base64}`;
}
