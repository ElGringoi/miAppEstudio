// Lógica pura de la foto de perfil propia (la guarda App.tsx en usuarios/{uid}/perfil/main, ADR-0009).

/** Lado de la foto guardada: 256 px alcanza para el avatar más grande (64 px en pantallas 4x). */
export const LADO_FOTO = 256;
/** Tope de la imagen original: las fotos de celular pesan 2–8 MB. */
export const MAX_BYTES_ORIGEN = 20 * 1024 * 1024;
/** Tope del data URL guardado (~150 KB), lejos del límite de 1 MiB por documento de Firestore. */
export const MAX_CARACTERES_FOTO = 200_000;

/** Recorte cuadrado centrado de una imagen de ancho × alto. */
export function recorteCuadrado(ancho: number, alto: number): { x: number; y: number; lado: number } {
  const lado = Math.min(ancho, alto);
  return { x: Math.round((ancho - lado) / 2), y: Math.round((alto - lado) / 2), lado };
}

/** Acepta cualquier image/*; tipo vacío también (algunas galerías de Android no lo mandan) y decide el navegador al abrirla. */
export function esImagenAceptada(tipo: string): boolean {
  return tipo === '' || tipo.startsWith('image/');
}

/** Lo que se guarda en Firestore: un data URL de imagen, no muy grande. */
export function fotoValida(valor: unknown): valor is string {
  return typeof valor === 'string'
    && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(valor)
    && valor.length <= MAX_CARACTERES_FOTO;
}

/** Foto a mostrar: la propia si hay, si no la de Google, si no ninguna (se muestran las iniciales). */
export function fotoAMostrar(propia: unknown, google: string | null | undefined): string | null {
  if (fotoValida(propia)) return propia;
  return google || null;
}
