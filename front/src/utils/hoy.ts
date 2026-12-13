import type { FSPersona, FSGrupo, FSInboxItem, FSRelacion, FSPendiente } from '../types';
import { diasHasta, proximaOcurrencia } from './helpers';

// Reglas de la pestaña Hoy del Segundo Cerebro. Todo lo que decide qué aparece
// vive acá, en funciones puras; CerebroHoy solo lo dibuja.

export const HOY_VENTANA_FECHAS  = 7;   // días hacia adelante
export const HOY_UMBRAL_FAMILIA  = 14;  // días sin contacto para alguien de Familia
export const HOY_UMBRAL_RESTO    = 30;  // días sin contacto para el resto con relación
export const HOY_MAX_FRIOS       = 5;
export const HOY_MINUTOS_TRABADO = 30;  // el programa corre cada 10 min: más de 30 es que se trabó

export type DuenoHoy = { tipo: 'persona' | 'grupo'; id: string; nombre: string };

export type FechaHoy = { id: string; titulo: string; iso: string; dias: number; dueno: DuenoHoy };
export type PendienteHoy = { pendiente: FSPendiente; dueno: DuenoHoy };
export type FrioHoy = { persona: FSPersona; dias: number; umbral: number };

export interface ResumenHoy {
  fechas:        FechaHoy[];
  pendientes:    PendienteHoy[];
  frios:         FrioHoy[];
  sinClasificar: FSInboxItem[];
}

const normalizar = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

const duenos = (personas: FSPersona[], grupos: FSGrupo[]) => [
  ...personas.map(p => ({ dueno: { tipo: 'persona' as const, id: p.id, nombre: p.apodo || p.nombre }, item: p })),
  ...grupos.map(g => ({ dueno: { tipo: 'grupo' as const, id: g.id, nombre: g.nombre }, item: g })),
];

/** Fechas clave de personas y grupos que caen entre hoy y los próximos 7 días. */
export function fechasDeLaSemana(personas: FSPersona[], grupos: FSGrupo[], hoy: string): FechaHoy[] {
  const out: FechaHoy[] = [];
  for (const { dueno, item } of duenos(personas, grupos)) {
    for (const f of item.fechasClave ?? []) {
      const prox = proximaOcurrencia(f.fecha, f.anual, hoy);
      if (prox && prox.dias <= HOY_VENTANA_FECHAS) out.push({ id: `${dueno.id}-${f.id}`, titulo: f.titulo, iso: prox.iso, dias: prox.dias, dueno });
    }
  }
  return out.sort((a, b) => a.dias - b.dias || a.titulo.localeCompare(b.titulo, 'es'));
}

/** Pendientes sin saldar con personas y grupos, del más viejo al más nuevo (los sin fecha al final). */
export function pendientesAbiertos(personas: FSPersona[], grupos: FSGrupo[]): PendienteHoy[] {
  const out: PendienteHoy[] = [];
  for (const { dueno, item } of duenos(personas, grupos)) {
    for (const p of item.pendientes ?? []) if (!p.saldado) out.push({ pendiente: p, dueno });
  }
  return out.sort((a, b) => (a.pendiente.fecha ?? '9999').localeCompare(b.pendiente.fecha ?? '9999'));
}

/** Última fecha (YYYY-MM-DD) en que hubo contacto: lo que registró el programa o lo cargado a mano. */
export function ultimoContactoDe(p: FSPersona): string | undefined {
  const fechas = [p.ultimoContacto?.slice(0, 10), ...(p.conexiones ?? []).map(c => c.fecha)]
    .filter((f): f is string => !!f);
  return fechas.length ? fechas.reduce((max, f) => (f > max ? f : max)) : undefined;
}

/** Días sin contacto a partir de los cuales alguien aparece. null = no se sigue (sin relación cargada). */
export function umbralDe(p: FSPersona, relaciones: FSRelacion[]): number | null {
  if (!p.relacion?.trim()) return null;
  const rel = relaciones.find(r => r.id === p.relacion);
  const esFamilia = p.relacion === 'familia' || normalizar(rel?.label ?? p.relacion) === 'familia';
  return esFamilia ? HOY_UMBRAL_FAMILIA : HOY_UMBRAL_RESTO;
}

/**
 * Personas con relación cargada que pasaron su umbral sin contacto, las más
 * atrasadas primero. Quien no tiene ningún contacto registrado no aparece: no
 * hay cómo saber cuánto pasó.
 */
export function contactosFrios(personas: FSPersona[], relaciones: FSRelacion[], hoy: string): FrioHoy[] {
  const out: FrioHoy[] = [];
  for (const persona of personas) {
    const umbral = umbralDe(persona, relaciones);
    const ultimo = ultimoContactoDe(persona);
    if (umbral === null || !ultimo) continue;
    const dias = diasHasta(hoy, ultimo);
    if (dias >= umbral) out.push({ persona, dias, umbral });
  }
  return out.sort((a, b) => b.dias - a.dias).slice(0, HOY_MAX_FRIOS);
}

/**
 * Ítems del inbox sin procesar, el más viejo primero: los del programa después
 * de 30 minutos, los anotados a mano enseguida.
 */
export function sinClasificar(inbox: FSInboxItem[], ahora: Date): FSInboxItem[] {
  const limite = ahora.getTime() - HOY_MINUTOS_TRABADO * 60_000;
  // Lo que anotaste a mano aparece enseguida: ya sabés que está ahí y querés
  // clasificarlo. Lo que trae el programa espera a que pase su ciclo.
  return inbox
    .filter(i => !i.procesado && (i.origen === 'manual' || Date.parse(i.recibidoEn) <= limite))
    .sort((a, b) => Date.parse(a.recibidoEn) - Date.parse(b.recibidoEn));
}

export function armarHoy(datos: {
  personas:   FSPersona[];
  grupos:     FSGrupo[];
  inbox:      FSInboxItem[];
  relaciones: FSRelacion[];
  hoy:        string;
  ahora:      Date;
}): ResumenHoy {
  return {
    fechas:        fechasDeLaSemana(datos.personas, datos.grupos, datos.hoy),
    pendientes:    pendientesAbiertos(datos.personas, datos.grupos),
    frios:         contactosFrios(datos.personas, datos.relaciones, datos.hoy),
    sinClasificar: sinClasificar(datos.inbox, datos.ahora),
  };
}
