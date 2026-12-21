import { describe, expect, it } from 'vitest';
import { leerCuenta, valorDe } from './firestore.js';

describe('valorDe', () => {
  it('pasa los valores de Firestore REST a JSON', () => {
    expect(valorDe({ mapValue: { fields: {
      n: { integerValue: '3' }, s: { stringValue: 'a' }, l: { arrayValue: { values: [{ stringValue: 'x' }] } }, z: { nullValue: null },
    } } })).toEqual({ n: 3, s: 'a', l: ['x'], z: null });
  });
});

describe('leerCuenta', () => {
  it('pide la variable y sus campos', () => {
    expect(() => leerCuenta(undefined)).toThrow('Falta');
    expect(() => leerCuenta('{"client_email":"a"}')).toThrow('incompleta');
  });
});
