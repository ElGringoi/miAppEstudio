import { describe, expect, it } from 'vitest';
import { MAX_CARACTERES_FOTO, esImagenAceptada, fotoAMostrar, fotoValida, recorteCuadrado } from './fotoPerfil';

const FOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';

describe('recorteCuadrado', () => {
  it('centra el recorte en fotos verticales y horizontales', () => {
    expect(recorteCuadrado(3000, 4000)).toEqual({ x: 0, y: 500, lado: 3000 });
    expect(recorteCuadrado(1920, 1080)).toEqual({ x: 420, y: 0, lado: 1080 });
  });
  it('no recorta una foto cuadrada', () => {
    expect(recorteCuadrado(500, 500)).toEqual({ x: 0, y: 0, lado: 500 });
  });
});

describe('esImagenAceptada', () => {
  it('acepta imágenes y tipo vacío', () => {
    expect(esImagenAceptada('image/jpeg')).toBe(true);
    expect(esImagenAceptada('image/heic')).toBe(true);
    expect(esImagenAceptada('')).toBe(true);
  });
  it('rechaza lo que no es imagen', () => {
    expect(esImagenAceptada('application/pdf')).toBe(false);
    expect(esImagenAceptada('video/mp4')).toBe(false);
  });
});

describe('fotoValida', () => {
  it('acepta un data URL de imagen', () => {
    expect(fotoValida(FOTO)).toBe(true);
  });
  it('rechaza otras cosas o fotos demasiado grandes', () => {
    expect(fotoValida('https://ejemplo.com/foto.jpg')).toBe(false);
    expect(fotoValida('data:text/html;base64,PGgxPg==')).toBe(false);
    expect(fotoValida(42)).toBe(false);
    expect(fotoValida('data:image/jpeg;base64,' + 'A'.repeat(MAX_CARACTERES_FOTO))).toBe(false);
  });
});

describe('fotoAMostrar', () => {
  it('prioriza la foto propia', () => {
    expect(fotoAMostrar(FOTO, 'https://google/foto')).toBe(FOTO);
  });
  it('cae a la de Google y después a ninguna', () => {
    expect(fotoAMostrar(undefined, 'https://google/foto')).toBe('https://google/foto');
    expect(fotoAMostrar('basura', null)).toBeNull();
  });
});
