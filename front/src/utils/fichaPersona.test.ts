import { describe, it, expect } from 'vitest';
import { armarFicha, radarPersona, esDatoProhibido, limitar } from './fichaPersona';
import type { FSPersona } from '../types';

const HOY = '2026-12-14';

const base: FSPersona = {
  id: 'p1', nombre: 'Martina',
  telefono: '+54 9 11 5555-0000',
  fechasClave: [{ id: 'f1', titulo: 'Cumple', tipo: 'cumple', fecha: '1998-12-20', anual: true }],
  conexiones: [{ id: 'c1', fecha: '2026-12-04', tipo: 'encuentro', notas: 'Asado' }],
  sparks: [{ id: 's1', tipo: 'pregunta', contenido: '¿Cómo te fue en el final?' }],
};

describe('armarFicha', () => {
  it('usa los datos cargados a mano con confianza alta', () => {
    const f = armarFicha(base, [], [], HOY);
    expect(f.identidad.find(d => d.campo === 'Teléfono')?.confianza).toBe('alta');
    expect(f.identidad.find(d => d.campo === 'Cumpleaños')?.valor).toBe('20 dic');
    expect(f.historia[0]).toMatchObject({ campo: '4 dic', valor: 'Encuentro: Asado' });
  });

  it('calcula los próximos pasos', () => {
    const f = armarFicha(base, [], [], HOY);
    expect(f.proximos.find(d => d.campo === 'Cumple que viene')?.valor).toBe('En 6 días');
    expect(f.proximos.find(d => d.campo === 'Último contacto')?.valor).toBe('Hace 10 días');
    expect(f.proximos.find(d => d.campo === 'Para preguntarle')).toBeTruthy();
  });

  it('suma los datos del agente y descarta temas prohibidos e inválidos', () => {
    const p: FSPersona = { ...base, perfil: { datos: {
      vida: [
        { campo: 'Trabajo', valor: 'Diseñadora', confianza: 'media', fuente: 'WhatsApp' },
        { campo: 'Religión', valor: 'x', confianza: 'alta' },
        { campo: 'Salud', valor: 'x', confianza: 'alta' },
        { campo: 'Vacío', valor: '  ', confianza: 'alta' },
      ],
    } } };
    const f = armarFicha(p, [], [], HOY);
    expect(f.vida.map(d => d.campo)).toEqual(['Trabajo']);
  });

  it('un dato de confianza baja no pisa uno alto, pero uno alto pisa uno bajo', () => {
    const p: FSPersona = { ...base, perfil: { datos: {
      identidad: [{ campo: 'Teléfono', valor: 'otro', confianza: 'baja' }],
      gustos: [
        { campo: 'Comida', valor: 'pizza', confianza: 'baja' },
        { campo: 'comida', valor: 'sushi', confianza: 'alta' },
      ],
    } } };
    const f = armarFicha(p, [], [], HOY);
    expect(f.identidad.find(d => d.campo === 'Teléfono')?.valor).toBe('+54 9 11 5555-0000');
    expect(f.gustos.find(d => d.campo.toLowerCase() === 'comida')?.valor).toBe('sushi');
  });

  it('deja las capas vacías cuando no hay nada', () => {
    const f = armarFicha({ id: 'x', nombre: 'Nadie' }, [], [], HOY);
    expect(Object.values(f).every(l => l.length === 0)).toBe(true);
  });
});

describe('radarPersona', () => {
  it('devuelve null sin puntajes', () => {
    expect(radarPersona({ id: 'x', nombre: 'a' })).toBeNull();
  });
  it('completa los ejes faltantes con 0 y limita a 0..10', () => {
    const r = radarPersona({ id: 'x', nombre: 'a', perfil: { radar: { carisma: 14, etica: 7 } } })!;
    expect(r.map(x => x.valor)).toEqual([10, 0, 0, 7, 0]);
    expect(r.map(x => x.eje)).toEqual(['Carisma', 'Inteligencia', 'Economía', 'Ética', 'Energía']);
  });
});

describe('esDatoProhibido / limitar', () => {
  it('detecta temas prohibidos con o sin acentos', () => {
    expect(esDatoProhibido('Política')).toBe(true);
    expect(esDatoProhibido('Número de DNI')).toBe(true);
    expect(esDatoProhibido('Comida favorita')).toBe(false);
  });
  it('limita y trata NaN como el mínimo', () => {
    expect(limitar(NaN, 0, 10)).toBe(0);
    expect(limitar(-3, 0, 10)).toBe(0);
  });
});
