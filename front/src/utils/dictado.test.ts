import { describe, expect, it } from 'vitest';
import { elegirFormatoGrabacion, formatoDuracion, mensajeErrorDictado, unirDictado } from './dictado';

describe('elegirFormatoGrabacion', () => {
  it('prefiere webm/opus y cae a mp4 en Safari', () => {
    expect(elegirFormatoGrabacion(() => true)).toBe('audio/webm;codecs=opus');
    expect(elegirFormatoGrabacion(t => t === 'audio/mp4')).toBe('audio/mp4');
  });
  it('deja que elija el navegador si no soporta ninguno', () => {
    expect(elegirFormatoGrabacion(() => false)).toBe('');
  });
});

describe('unirDictado', () => {
  it('usa el dictado tal cual si no había nada', () => {
    expect(unirDictado('', '  Hoy fui al gym. ')).toBe('Hoy fui al gym.');
    expect(unirDictado('   ', 'Hola')).toBe('Hola');
  });
  it('agrega con un espacio al final de lo escrito', () => {
    expect(unirDictado('Estudié.', 'Después cené.')).toBe('Estudié. Después cené.');
  });
  it('respeta el espacio o salto de línea que ya había', () => {
    expect(unirDictado('Estudié.\n', 'Después cené.')).toBe('Estudié.\nDespués cené.');
  });
  it('no toca nada si el dictado vino vacío', () => {
    expect(unirDictado('Estudié.', '   ')).toBe('Estudié.');
  });
});

describe('formatoDuracion', () => {
  it('formatea minutos y segundos', () => {
    expect(formatoDuracion(0)).toBe('0:00');
    expect(formatoDuracion(7.9)).toBe('0:07');
    expect(formatoDuracion(75)).toBe('1:15');
    expect(formatoDuracion(-3)).toBe('0:00');
  });
});

describe('mensajeErrorDictado', () => {
  it('explica los errores del micrófono', () => {
    expect(mensajeErrorDictado({ name: 'NotAllowedError' })).toMatch(/Permití/);
    expect(mensajeErrorDictado({ name: 'NotFoundError' })).toMatch(/No encontré/);
    expect(mensajeErrorDictado({ name: 'NotReadableError' })).toMatch(/ocupado/);
  });
  it('usa el mensaje del servidor si lo hay', () => {
    expect(mensajeErrorDictado(new Error('Demasiados audios seguidos.'))).toBe('Demasiados audios seguidos.');
  });
  it('tiene un mensaje por defecto', () => {
    expect(mensajeErrorDictado(null)).toBe('No se pudo transcribir el audio.');
  });
});
