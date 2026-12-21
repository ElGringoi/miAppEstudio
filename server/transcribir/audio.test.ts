import { describe, expect, it } from 'vitest';
import { MAX_AUDIO_BYTES, decodificarAudio, extensionDeAudio, limpiarTranscripcion } from './audio';

describe('extensionDeAudio', () => {
  it('reconoce lo que graban Chrome y Safari', () => {
    expect(extensionDeAudio('audio/webm;codecs=opus')).toBe('webm');
    expect(extensionDeAudio('audio/mp4')).toBe('m4a');
    expect(extensionDeAudio(' AUDIO/OGG; codecs=opus')).toBe('ogg');
  });
  it('rechaza formatos desconocidos o vacíos', () => {
    expect(extensionDeAudio('video/mp4')).toBeNull();
    expect(extensionDeAudio('')).toBeNull();
    expect(extensionDeAudio(undefined)).toBeNull();
  });
});

describe('decodificarAudio', () => {
  it('decodifica base64 válido', () => {
    const r = decodificarAudio(Buffer.from('hola mundo').toString('base64'));
    expect(r.ok && r.datos.toString()).toBe('hola mundo');
  });
  it('rechaza vacío, basura y audios demasiado largos', () => {
    expect(decodificarAudio('')).toEqual({ ok: false, error: 'vacio' });
    expect(decodificarAudio(42)).toEqual({ ok: false, error: 'vacio' });
    expect(decodificarAudio('no es base64!')).toEqual({ ok: false, error: 'invalido' });
    const grande = Buffer.alloc(MAX_AUDIO_BYTES + 10).toString('base64');
    expect(decodificarAudio(grande)).toEqual({ ok: false, error: 'grande' });
  });
});

describe('limpiarTranscripcion', () => {
  it('ordena espacios', () => {
    expect(limpiarTranscripcion('  Hoy   fui al gym. ')).toBe('Hoy fui al gym.');
  });
  it('saca las frases fantasma de Whisper', () => {
    expect(limpiarTranscripcion('Subtítulos realizados por la comunidad de Amara.org')).toBe('');
    expect(limpiarTranscripcion('Estudié dos horas. ¡Gracias por ver el video!')).toBe('Estudié dos horas.');
  });
  it('descarta los segmentos que no son voz', () => {
    const segmentos = [
      { text: ' Llamar a mamá.', no_speech_prob: 0.05 },
      { text: ' Gracias.', no_speech_prob: 0.95 },
    ];
    expect(limpiarTranscripcion('Llamar a mamá. Gracias.', segmentos)).toBe('Llamar a mamá.');
  });
  it('devuelve vacío si solo queda puntuación', () => {
    expect(limpiarTranscripcion(' ... ')).toBe('');
  });
});
