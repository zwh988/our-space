/**
 * Shrinks a photo on the device before upload: longest side at most `maxSide` px, JPEG.
 * Phone photos (often 3–12 MB) end up around 150–400 kB. Also drops EXIF data such as GPS.
 */
export async function compressPhoto(file: Blob, maxSide = 1600, quality = 0.82): Promise<Blob> {
  const bitmap = await decode(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const w = Math.max(1, Math.round(bitmap.width * scale))
  const h = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not process the photo')
  ctx.drawImage(bitmap, 0, 0, w, h)
  if ('close' in bitmap) bitmap.close()
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', quality))
  if (!blob) throw new Error('Could not process the photo')
  return blob
}

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      /* fall back to an <img> (older Safari, unusual formats) */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } catch {
    throw new Error('That file doesn’t look like a photo this device can open')
  } finally {
    URL.revokeObjectURL(url)
  }
}
