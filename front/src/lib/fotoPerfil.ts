// Prepara la foto de perfil en el navegador: la recorta al centro, la achica a 256 × 256 y la
// pasa a JPEG. Así se guarda en Firestore como un data URL chico, sin servicio de archivos.

import { LADO_FOTO, MAX_BYTES_ORIGEN, esImagenAceptada, fotoValida, recorteCuadrado } from '../utils/fotoPerfil';

type Imagen = CanvasImageSource & { width: number; height: number };

function abrirConImg(archivo: Blob): Promise<Imagen> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No pude abrir esa imagen. Probá con una JPG o PNG.')); };
    img.src = url;
  });
}

async function abrirImagen(archivo: Blob): Promise<Imagen> {
  // createImageBitmap respeta la orientación EXIF de las fotos del celular.
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(archivo); } catch { /* algunos formatos solo los abre <img> */ }
  }
  return abrirConImg(archivo);
}

export async function prepararFotoPerfil(archivo: File): Promise<string> {
  if (!esImagenAceptada(archivo.type)) throw new Error('Elegí una imagen.');
  if (archivo.size > MAX_BYTES_ORIGEN) throw new Error('La imagen es muy pesada (máximo 20 MB).');

  const imagen = await abrirImagen(archivo);
  const { x, y, lado } = recorteCuadrado(imagen.width, imagen.height);
  if (!lado) throw new Error('No pude abrir esa imagen. Probá con una JPG o PNG.');

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LADO_FOTO;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Tu navegador no pudo procesar la imagen.');
  ctx.fillStyle = '#0f131d'; // fondo para PNG con transparencia
  ctx.fillRect(0, 0, LADO_FOTO, LADO_FOTO);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(imagen, x, y, lado, lado, 0, 0, LADO_FOTO, LADO_FOTO);
  if ('close' in imagen && typeof imagen.close === 'function') imagen.close();

  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  if (!fotoValida(dataUrl)) throw new Error('No se pudo procesar la imagen.');
  return dataUrl;
}
