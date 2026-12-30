import { supabase } from '@/lib/supabase'

const photos = () => supabase.storage.from('photos')

/** Photos are saved as a path. Ones that start with "/" come with the website. */
export function photoUrl(path: string) {
  return path.startsWith('/') ? path : photos().getPublicUrl(path).data.publicUrl
}

/** Makes a photo small enough for slow phones and free storage. Drawing it again also drops where it was taken. */
export async function shrinkPhoto(file: File) {
  const picture = await createImageBitmap(file).catch(() => { throw new Error('This photo could not be opened. Try a JPG or PNG.') })
  const scale = Math.min(1, 960 / Math.max(picture.width, picture.height))
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) })
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#fff' // JPEG has no transparency
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.8)
}

/** Saves a shrunken photo in the outlet's own folder and returns its path. */
export async function uploadPhoto(outletId: string, dataUrl: string) {
  const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0))
  const path = `${outletId}/${crypto.randomUUID()}.jpg`
  const { error } = await photos().upload(path, new Blob([bytes], { type: 'image/jpeg' }), { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw error
  return path
}

/** Best effort: a leftover file costs a little space, but must not make a finished save look failed. */
export async function removePhoto(path: string | null) {
  if (path && !path.startsWith('/')) await photos().remove([path]).catch(console.error)
}
