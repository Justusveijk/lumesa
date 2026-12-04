import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * The menu reader takes images up to about 1,600 pixels on the long side; bigger ones are refused or
 * cost more for no gain. Phone photos are 4,000 or more, and photos from the library may be HEIC.
 * So every page is turned into a JPEG of at most LONG_EDGE pixels before it is sent.
 */
const LONG_EDGE = 1568;

export async function prepareMenuPhoto(uri: string, width?: number, height?: number): Promise<string | null> {
  try {
    const ctx = ImageManipulator.manipulate(uri);
    const w = width ?? 0;
    const h = height ?? 0;
    if (w === 0 || h === 0) ctx.resize({ width: LONG_EDGE });
    else if (Math.max(w, h) > LONG_EDGE) ctx.resize(w >= h ? { width: LONG_EDGE } : { height: LONG_EDGE });
    const image = await ctx.renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
    return saved.base64 ?? null;
  } catch {
    return null;
  }
}
