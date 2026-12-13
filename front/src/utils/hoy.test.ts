import { describe, expect, it } from 'vitest';
import type { FSGrupo, FSInboxItem, FSPendiente, FSPersona, FSRelacion } from '../types';
import {
  armarHoy, contactosFrios, fechasDeLaSemana, pendientesAbiertos, sinClasificar, ultimoContactoDe, umbralDe,
} from './hoy';

const HOY = '2026-12-13';

const persona = (over: Partial<FSPersona> = {}): FSPersona => ({ id: 'p1', nombre: 'Agustín', ...over });
const grupo = (over: Partial<FSGrupo> = {}): FSGrupo => ({ id: 'g1', nombre: 'Los del club', ...over });
const pendiente = (over: Partial<FSPendiente> = {}): FSPendiente => ({
  id: 'pe1', descripcion: 'Asado', direccion: 'le_debo', saldado: false, ...over,
});
const item = (over: Partial<FSInboxItem> = {}): FSInboxItem => ({
  id: 'i1', texto: 'hola', origen: 'agente', recibidoEn: '2026-12-13T10:00:00-03:00', ...over,
});
const RELACIONES: FSRelacion[] = [
  { id: 'familia', label: 'Familia', icon: '', color: '' },
  { id: 'r-abuela', label: 'Familia', icon: '', color: '' },
  { id: 'amigo', label: 'Amigo', icon: '', color: '' },
];

describe('fechasDeLaSemana', () => {
  it('incluye hoy y hasta 7 días adelante, ordenadas por cercanía', () => {
    const p = persona({ fechasClave: [
      { id: 'f1', titulo: 'Cumpleaños', tipo: 'cumple', fecha: '1995-12-18', anual: true },
      { id: 'f2', titulo: 'Aniversario', tipo: 'aniversario', fecha: '2020-12-13', anual: true },
      { id: 'f3', titulo: 'Lejos', tipo: 'otro', fecha: '2026-12-21', anual: false },
    ] });
    const r = fechasDeLaSemana([p], [], HOY);
    expect(r.map(f => [f.titulo, f.dias])).toEqual([['Aniversario', 0], ['Cumpleaños', 5]]);
    expect(r[1].iso).toBe('2026-12-18');
  });

  it('el día 7 entra; una fecha única que ya pasó no', () => {
    const p = persona({ fechasClave: [
      { id: 'f1', titulo: 'Justo', tipo: 'otro', fecha: '2026-12-20', anual: false },
      { id: 'f2', titulo: 'Pasada', tipo: 'otro', fecha: '2026-12-01', anual: false },
    ] });
    expect(fechasDeLaSemana([p], [], HOY).map(f => f.titulo)).toEqual(['Justo']);
  });

  it('una fecha anual de principios de enero cruza el año', () => {
    const p = persona({ fechasClave: [{ id: 'f1', titulo: 'Cumple', tipo: 'cumple', fecha: '1990-01-02', anual: false }] });
    expect(fechasDeLaSemana([p], [], '2026-12-30')).toEqual([]);
    const anual = persona({ fechasClave: [{ id: 'f1', titulo: 'Cumple', tipo: 'cumple', fecha: '1990-01-02', anual: true }] });
    expect(fechasDeLaSemana([anual], [], '2026-12-30')[0]).toMatchObject({ iso: '2027-01-02', dias: 3 });
  });

  it('suma las fechas de los grupos con su dueño', () => {
    const g = grupo({ fechasClave: [{ id: 'f1', titulo: 'Asado anual', tipo: 'otro', fecha: '2026-12-15', anual: false }] });
    expect(fechasDeLaSemana([], [g], HOY)[0].dueno).toEqual({ tipo: 'grupo', id: 'g1', nombre: 'Los del club' });
  });

  it('usa el apodo como nombre visible', () => {
    const p = persona({ apodo: 'Agus', fechasClave: [{ id: 'f1', titulo: 'Cumple', tipo: 'cumple', fecha: '2026-12-14', anual: false }] });
    expect(fechasDeLaSemana([p], [], HOY)[0].dueno.nombre).toBe('Agus');
  });
});

describe('pendientesAbiertos', () => {
  it('saca los saldados y ordena del más viejo al más nuevo, sin fecha al final', () => {
    const p = persona({ pendientes: [
      pendiente({ id: 'a', descripcion: 'Sin fecha' }),
      pendiente({ id: 'b', descripcion: 'Nuevo', fecha: '2026-12-01' }),
      pendiente({ id: 'c', descripcion: 'Saldado', fecha: '2026-10-01', saldado: true }),
    ] });
    const g = grupo({ pendientes: [pendiente({ id: 'd', descripcion: 'Viejo', fecha: '2026-11-02', direccion: 'me_debe' })] });
    expect(pendientesAbiertos([p], [g]).map(x => x.pendiente.descripcion)).toEqual(['Viejo', 'Nuevo', 'Sin fecha']);
  });
});

describe('ultimoContactoDe', () => {
  it('toma la fecha más reciente entre ultimoContacto y las conexiones', () => {
    const p = persona({
      ultimoContacto: '2026-11-20T18:30:00-03:00',
      conexiones: [{ id: 'c1', fecha: '2026-11-25', tipo: 'llamada' }, { id: 'c2', fecha: '2026-10-01', tipo: 'visita' }],
    });
    expect(ultimoContactoDe(p)).toBe('2026-11-25');
    expect(ultimoContactoDe(persona({ ultimoContacto: '2026-12-01T09:00:00-03:00' }))).toBe('2026-12-01');
  });

  it('sin datos devuelve undefined', () => {
    expect(ultimoContactoDe(persona())).toBeUndefined();
  });
});

describe('umbralDe', () => {
  it('Familia tiene 14 días, por id o por etiqueta; el resto 30', () => {
    expect(umbralDe(persona({ relacion: 'familia' }), RELACIONES)).toBe(14);
    expect(umbralDe(persona({ relacion: 'r-abuela' }), RELACIONES)).toBe(14);
    expect(umbralDe(persona({ relacion: 'Família ' }), RELACIONES)).toBe(14);
    expect(umbralDe(persona({ relacion: 'amigo' }), RELACIONES)).toBe(30);
    expect(umbralDe(persona({ relacion: 'vecino' }), RELACIONES)).toBe(30);
  });

  it('sin relación no se sigue', () => {
    expect(umbralDe(persona(), RELACIONES)).toBeNull();
    expect(umbralDe(persona({ relacion: '  ' }), RELACIONES)).toBeNull();
  });
});

describe('contactosFrios', () => {
  const conContacto = (id: string, relacion: string | undefined, fecha: string) =>
    persona({ id, nombre: id, relacion, conexiones: [{ id: 'c', fecha, tipo: 'mensaje' }] });

  it('aparece quien pasó su umbral; familia antes que el resto', () => {
    const r = contactosFrios([
      conContacto('mama', 'familia', '2026-11-29'),   // 14 días: entra
      conContacto('tia', 'familia', '2026-11-30'),    // 13 días: no
      conContacto('tomas', 'amigo', '2026-11-13'),    // 30 días: entra
      conContacto('juli', 'amigo', '2026-11-20'),     // 23 días: no
    ], RELACIONES, HOY);
    expect(r.map(f => [f.persona.id, f.dias, f.umbral])).toEqual([['tomas', 30, 30], ['mama', 14, 14]]);
  });

  it('deja afuera a quien no tiene relación o no tiene ningún contacto', () => {
    const r = contactosFrios([
      conContacto('sin-rel', undefined, '2026-01-01'),
      persona({ id: 'sin-datos', relacion: 'amigo' }),
    ], RELACIONES, HOY);
    expect(r).toEqual([]);
  });

  it('muestra como máximo 5, los más atrasados primero', () => {
    const muchos = Array.from({ length: 7 }, (_, i) => conContacto(`p${i}`, 'amigo', `2026-10-0${i + 1}`));
    const r = contactosFrios(muchos, RELACIONES, HOY);
    expect(r.map(f => f.persona.id)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4']);
  });
});

describe('sinClasificar', () => {
  const ahora = new Date('2026-12-13T12:00:00-03:00');

  it('trae los no procesados con 30 minutos o más, el más viejo primero', () => {
    const r = sinClasificar([
      item({ id: 'reciente', recibidoEn: '2026-12-13T11:45:00-03:00' }),
      item({ id: 'justo', recibidoEn: '2026-12-13T11:30:00-03:00' }),
      item({ id: 'viejo', recibidoEn: '2026-12-12T09:00:00-03:00' }),
      item({ id: 'hecho', recibidoEn: '2026-12-12T08:00:00-03:00', procesado: true }),
    ], ahora);
    expect(r.map(i => i.id)).toEqual(['viejo', 'justo']);
  });

  it('trae enseguida lo anotado a mano, pero no si ya se procesó', () => {
    const r = sinClasificar([
      item({ id: 'mio', origen: 'manual', recibidoEn: '2026-12-13T11:59:00-03:00' }),
      item({ id: 'agente', recibidoEn: '2026-12-13T11:59:00-03:00' }),
      item({ id: 'mio-hecho', origen: 'manual', recibidoEn: '2026-12-13T11:00:00-03:00', procesado: true }),
    ], ahora);
    expect(r.map(i => i.id)).toEqual(['mio']);
  });
});

describe('armarHoy', () => {
  it('junta las cuatro tarjetas y queda todo vacío sin datos', () => {
    expect(armarHoy({ personas: [], grupos: [], inbox: [], relaciones: RELACIONES, hoy: HOY, ahora: new Date() }))
      .toEqual({ fechas: [], pendientes: [], frios: [], sinClasificar: [] });
  });
});
