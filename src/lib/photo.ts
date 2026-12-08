/** Shrinks a phone photo to a reasonable JPEG before using or uploading it. */
async function decode(file: File): Promise<CanvasImageSource & { width: number; height: number }> {
  try {
    return await createImageBitmap(file)
  } catch {
    // older Safari: go through a plain <img>
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return img
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
  }
}

export async function shrinkPhoto(file: File, max = 1400): Promise<File> {
  const bmp = await decode(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k)
  c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const blob: Blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No pudimos leer la foto'))), 'image/jpeg', 0.86))
  return new File([blob], 'mascota.jpg', { type: 'image/jpeg' })
}

/** photos set in the panel are full URLs; the built-in ones live in /public */
export const photoSrc = (url: string) => (/^(https?:|data:|blob:)/.test(url) ? url : `${import.meta.env.BASE_URL}${url.replace(/^\//, '')}`)
