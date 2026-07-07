/**
 * Comprime una imagen en el navegador antes de subirla: máximo 1600px
 * por lado, JPEG calidad 0.82. Una foto de 12MP (~5MB) queda en ~300KB,
 * clave para maestros con datos móviles limitados.
 */
export async function compressImage(file: File): Promise<Blob> {
  const MAX = 1600;

  const bitmap = await createImageBitmap(file);
  let { width, height } = bitmap;

  if (width > MAX || height > MAX) {
    const scale = MAX / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob ?? file),
      "image/jpeg",
      0.82
    );
  });
}
