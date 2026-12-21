// Resumen numérico para los widgets del celular (GET /api/widget).
// Solo números: ni nombres de hábitos ni títulos de Rocas, porque la dirección es pública.

import { sumarDias } from '../diario/fecha.js';

export type HabitoWidget = { recurrence?: string; diasSemana?: number[]; completedDates?: string[]; fechaCompletado?: string | null };
export type RocaWidget = { progreso?: number; meta?: number; semana?: string };

export type DiaWidget = { fecha: string; hechos: number; activos: number };
export type ResumenWidget = {
  hoy: string;
  habitos: { activosHoy: number; hechosHoy: number; dias: DiaWidget[] };
  rocas: { cantidad: number; progreso: number; meta: number };
};

const DIAS = 30;

function diaSemana(iso: string): number {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

/** Igual que isHabitActiveToday de la app; los de "1× por semana" no cuentan por día. */
export function activoEl(h: HabitoWidget, fecha: string): boolean {
  const rec = h.recurrence ?? 'daily';
  const dow = diaSemana(fecha);
  if (rec === 'once_week') return false;
  if (rec === 'weekdays') return dow >= 1 && dow <= 5;
  if (rec === 'weekly') return (h.diasSemana ?? []).includes(dow);
  return true;
}

export function hechoEl(h: HabitoWidget, fecha: string): boolean {
  return h.fechaCompletado === fecha || (h.completedDates ?? []).includes(fecha);
}

const numero = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export function resumir(habitos: HabitoWidget[], rocas: RocaWidget[], hoy: string): ResumenWidget {
  const dias: DiaWidget[] = [];
  for (let i = DIAS - 1; i >= 0; i--) {
    const fecha = sumarDias(hoy, -i);
    const activos = habitos.filter(h => activoEl(h, fecha));
    dias.push({ fecha, activos: activos.length, hechos: activos.filter(h => hechoEl(h, fecha)).length });
  }
  const delMes = rocas.filter(r => r.semana === hoy.slice(0, 7));
  const ultimo = dias[dias.length - 1];
  return {
    hoy,
    habitos: { activosHoy: ultimo.activos, hechosHoy: ultimo.hechos, dias },
    rocas: {
      cantidad: delMes.length,
      progreso: delMes.reduce((s, r) => s + Math.min(numero(r.progreso), numero(r.meta)), 0),
      meta: delMes.reduce((s, r) => s + numero(r.meta), 0),
    },
  };
}
