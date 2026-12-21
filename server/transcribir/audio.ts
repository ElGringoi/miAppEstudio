// Lógica pura de la transcripción de audios (la usa api/transcribir.ts).

/** Límite del audio ya decodificado. En base64 ocupa ~4 MB, debajo de los 4,5 MB que acepta Vercel. */
export const MAX_AUDIO_BYTES = 3 * 1024 * 1024;

/** Modelo de Whisper en Groq: rápido y bueno en español. */
export const MODELO_TRANSCRIPCION = 'whisper-large-v3-turbo';

/** Transcripciones por minuto por usuario. */
export const TRANSCRIPCIONES_POR_MINUTO = 10;

// Formatos que graban los navegadores (Chrome/Android: webm; Safari/iPhone: mp4) → extensión que entiende Groq.
const EXTENSIONES: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
};

/** "audio/webm;codecs=opus" → "webm". null si el formato no se acepta. */
export function extensionDeAudio(tipo: unknown): string | null {
  if (typeof tipo !== 'string') return null;
  const base = tipo.split(';')[0].trim().toLowerCase();
  return EXTENSIONES[base] ?? null;
}

export type AudioDecodificado =
  | { ok: true; datos: Buffer }
  | { ok: false; error: 'vacio' | 'invalido' | 'grande' };

/** Decodifica el audio que manda el cliente en base64 y controla el tamaño antes de decodificar. */
export function decodificarAudio(base64: unknown): AudioDecodificado {
  if (typeof base64 !== 'string' || base64.length === 0) return { ok: false, error: 'vacio' };
  if (Math.floor(base64.length * 3 / 4) > MAX_AUDIO_BYTES + 2) return { ok: false, error: 'grande' };
  if (base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return { ok: false, error: 'invalido' };
  const datos = Buffer.from(base64, 'base64');
  if (datos.length === 0) return { ok: false, error: 'vacio' };
  if (datos.length > MAX_AUDIO_BYTES) return { ok: false, error: 'grande' };
  return { ok: true, datos };
}

// Frases que Whisper "inventa" cuando hay silencio o ruido (vienen de subtítulos de YouTube).
const ALUCINACIONES = [
  /subt[ií]tulos? (realizados|creados|hechos) por la comunidad de amara\.org/gi,
  /subt[ií]tulos? por la comunidad de amara\.org/gi,
  /¡?gracias por ver(lo)?( el video)?!?/gi,
  /¡?suscr[ií]bete( al canal)?!?/gi,
  /amara\.org/gi,
];

export interface SegmentoWhisper { text?: string; no_speech_prob?: number }

/**
 * Arma el texto final: descarta los segmentos que Whisper marca como "casi seguro no es voz"
 * y saca las frases fantasma típicas. Devuelve '' si no quedó nada dicho.
 */
export function limpiarTranscripcion(texto: string, segmentos?: SegmentoWhisper[]): string {
  let base = texto;
  if (segmentos?.length) {
    base = segmentos
      .filter(s => (s.no_speech_prob ?? 0) < 0.8)
      .map(s => s.text ?? '')
      .join(' ');
  }
  for (const re of ALUCINACIONES) base = base.replace(re, ' ');
  const limpio = base.replace(/\s+/g, ' ').trim();
  // Si solo quedó puntuación suelta, no se dijo nada.
  return /[\p{L}\p{N}]/u.test(limpio) ? limpio : '';
}
