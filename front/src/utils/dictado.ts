// Lógica pura del dictado por voz (la usan hooks/useDictado.ts y components/BotonDictado.tsx).

/** Máximo de grabación: el servidor acepta hasta ~3 MB de audio. */
export const MAX_SEGUNDOS_DICTADO = 180;
export const MAX_BYTES_DICTADO = 3 * 1024 * 1024;

// En orden de preferencia: Chrome/Android graban webm/opus, Safari/iPhone graban mp4.
const FORMATOS = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

/** Primer formato que el navegador puede grabar; '' para dejar el que elija el navegador. */
export function elegirFormatoGrabacion(soporta: (tipo: string) => boolean): string {
  return FORMATOS.find(t => soporta(t)) ?? '';
}

/** Agrega lo dictado al final de lo que ya estaba escrito, con un espacio o salto de línea entre medio. */
export function unirDictado(previo: string, dictado: string): string {
  const nuevo = dictado.trim();
  if (!nuevo) return previo;
  if (!previo.trim()) return nuevo;
  if (/\s$/.test(previo)) return previo + nuevo;
  return `${previo} ${nuevo}`;
}

/** 7 → "0:07", 75 → "1:15". */
export function formatoDuracion(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Mensaje para el usuario según el error que tiró el navegador o el servidor. */
export function mensajeErrorDictado(error: unknown): string {
  const nombre = error instanceof Error || (typeof error === 'object' && error !== null && 'name' in error)
    ? String((error as { name?: unknown }).name ?? '')
    : '';
  if (nombre === 'NotAllowedError' || nombre === 'SecurityError') return 'Permití el uso del micrófono para dictar.';
  if (nombre === 'NotFoundError' || nombre === 'OverconstrainedError') return 'No encontré un micrófono.';
  if (nombre === 'NotReadableError') return 'El micrófono está ocupado por otra app.';
  if (error instanceof Error && error.message) return error.message;
  return 'No se pudo transcribir el audio.';
}
