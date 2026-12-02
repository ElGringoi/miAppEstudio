import type { AnimoNivel, FSHabito, FSSeguimientoDia } from '../types';
import { isHabitActiveToday, isHabitDoneToday } from './helpers';
import { hoyLocal } from './fecha';

// Escala de ánimo del tracker (de más a menos feliz). Etiquetas en español rioplatense.
export const ANIMOS: { nivel: AnimoNivel; label: string }[] = [
  { nivel: 5, label: 'Muy feliz' },
  { nivel: 4, label: 'Feliz' },
  { nivel: 3, label: 'Neutral' },
  { nivel: 2, label: 'Cansado' },
  { nivel: 1, label: 'Triste' },
];

export const ANIMO_LABEL: Record<AnimoNivel, string> = {
  5: 'Muy feliz', 4: 'Feliz', 3: 'Neutral', 2: 'Cansado', 1: 'Triste',
};

export const SUENO_MAX = 24;

/** Todas las fechas YYYY-MM-DD del mes de `hoy`, en orden. */
export function diasDelMes(hoy: string = hoyLocal()): string[] {
  const [anio, mes] = hoy.split('-').map(Number);
  const cantidad = new Date(anio, mes, 0).getDate();
  const prefijo = `${anio}-${String(mes).padStart(2, '0')}`;
  return Array.from({ length: cantidad }, (_, i) => `${prefijo}-${String(i + 1).padStart(2, '0')}`);
}

export type EstadoCelda = 'hecho' | 'fallado' | 'pendiente' | 'futuro' | 'no_aplica';

/**
 * Estado de un hábito en un día. Hábitos "una vez por semana": solo cuentan
 * el día en que se hicieron, así que los demás días de esa semana no aplican.
 */
export function estadoHabitoDia(h: FSHabito, fecha: string, hoy: string = hoyLocal()): EstadoCelda {
  if (fecha > hoy) return 'futuro';
  if (h.recurrence === 'once_week') {
    return (h.completedDates ?? []).includes(fecha) ? 'hecho' : 'no_aplica';
  }
  if (!isHabitActiveToday(h, fecha)) return 'no_aplica';
  if (isHabitDoneToday(h, fecha)) return 'hecho';
  return fecha === hoy ? 'pendiente' : 'fallado';
}

/** Hechos sobre días que ya se podían cumplir (hoy cuenta como cumplible, pero pendiente). */
export function resumenHabitoMes(h: FSHabito, dias: string[], hoy: string = hoyLocal()) {
  let hechos = 0;
  let aplicables = 0;
  for (const dia of dias) {
    const estado = estadoHabitoDia(h, dia, hoy);
    if (estado === 'hecho') { hechos++; aplicables++; }
    else if (estado === 'fallado' || estado === 'pendiente') aplicables++;
  }
  return { hechos, aplicables };
}

/** Convierte lo que escribe el usuario en horas (acepta coma decimal). Null si no es válido. */
export function parsearHoras(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.');
  if (limpio === '') return null;
  const n = Number(limpio);
  if (!Number.isFinite(n) || n < 0 || n > SUENO_MAX) return null;
  return Math.round(n * 2) / 2; // pasos de media hora
}

export interface PuntoMes { dia: number; sueno: number | null; animo: number | null }

/** Serie del mes para los gráficos: un punto por día, null si no hay dato. */
export function serieMes(
  dias: string[],
  seguimiento: Record<string, FSSeguimientoDia | undefined>,
): PuntoMes[] {
  return dias.map((fecha, i) => {
    const s = seguimiento[fecha];
    return { dia: i + 1, sueno: s?.sueno ?? null, animo: s?.animo ?? null };
  });
}
