export async function resizePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 15 * 1024 * 1024)
    throw Error('请选择 15 MB 以内的 JPG、PNG 或 WebP 照片')
  let img
  try {
    img = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1, 720 / Math.max(img.width, img.height))
    canvas.width = Math.max(1, img.width * ratio)
    canvas.height = Math.max(1, img.height * ratio)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.91)
  } catch {
    throw Error('无法读取该照片，请更换文件')
  } finally {
    img?.close()
  }
}
