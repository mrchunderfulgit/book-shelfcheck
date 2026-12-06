import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/**
 * Lets the parent take or pick a photo, then shrinks it to about 2000px on the long side
 * (plenty for reading printed text, much faster to upload) and returns it as base64 JPEG.
 * Library mode allows picking up to 5 photos (for a list that spans pages). Returns [] if they cancel.
 */
export async function getPhotos(source: 'camera' | 'library'): Promise<string[]> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Camera permission is needed to scan books. You can turn it on in Settings.');
  }
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 1,
    allowsEditing: false,
    allowsMultipleSelection: source === 'library',
    selectionLimit: 5,
  };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (result.canceled || !result.assets?.length) return [];
  const out: string[] = [];
  for (const asset of result.assets) out.push(await shrink(asset));
  return out;
}

async function shrink(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const longSide = Math.max(asset.width, asset.height);
  const ctx = ImageManipulator.manipulate(asset.uri);
  if (longSide > 2000) {
    ctx.resize(asset.width >= asset.height ? { width: 2000 } : { height: 2000 });
  }
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  if (!saved.base64) throw new Error('Could not read the photo. Try again.');
  return saved.base64;
}
