import { describe, expect, it } from 'vitest';
import type { FSHabito, FSSeguimientoDia } from '../types';
import {
  diasDelMes, estadoHabitoDia, parsearHoras, resumenHabitoMes, serieMes,
} from './seguimiento';

// 2026-11-10 es martes (ISO 2).
const HOY = '2026-11-10';

const habito = (extra: Partial<FSHabito> = {}): FSHabito => ({
  id: 'h1', nombre: 'Leer', stat: 'inteligencia', fechaCompletado: null, ...extra,
});

describe('diasDelMes', () => {
  it('devuelve todos los días del mes de hoy', () => {
    const dias = diasDelMes(HOY);
    expect(dias).toHaveLength(30);
    expect(dias[0]).toBe('2026-11-01');
    expect(dias[29]).toBe('2026-11-30');
  });

  it('respeta años bisiestos', () => {
    expect(diasDelMes('2028-02-15')).toHaveLength(29);
    expect(diasDelMes('2026-02-15')).toHaveLength(28);
  });
});

describe('estadoHabitoDia', () => {
  it('marca hecho, fallado, pendiente y futuro en un hábito diario', () => {
    const h = habito({ completedDates: ['2026-11-09'] });
    expect(estadoHabitoDia(h, '2026-11-09', HOY)).toBe('hecho');
    expect(estadoHabitoDia(h, '2026-11-08', HOY)).toBe('fallado');
    expect(estadoHabitoDia(h, HOY, HOY)).toBe('pendiente');
    expect(estadoHabitoDia(h, '2026-11-11', HOY)).toBe('futuro');
  });

  it('no aplica los días que el hábito no corresponde (lun a vie)', () => {
    const h = habito({ recurrence: 'weekdays' });
    expect(estadoHabitoDia(h, '2026-11-08', HOY)).toBe('no_aplica'); // domingo
    expect(estadoHabitoDia(h, '2026-11-09', HOY)).toBe('fallado'); // lunes
  });

  it('en semanal solo aplica los días elegidos', () => {
    const h = habito({ recurrence: 'weekly', diasSemana: [2] }); // martes
    expect(estadoHabitoDia(h, '2026-11-09', HOY)).toBe('no_aplica');
    expect(estadoHabitoDia(h, '2026-11-03', HOY)).toBe('fallado');
  });

  it('una vez por semana solo marca el día en que se hizo', () => {
    const h = habito({ recurrence: 'once_week', completedDates: ['2026-11-04'] });
    expect(estadoHabitoDia(h, '2026-11-04', HOY)).toBe('hecho');
    expect(estadoHabitoDia(h, '2026-11-05', HOY)).toBe('no_aplica');
  });
});

describe('resumenHabitoMes', () => {
  it('cuenta hechos sobre días cumplibles hasta hoy', () => {
    const h = habito({ completedDates: ['2026-11-01', '2026-11-02', '2026-11-04'] });
    // Del 1 al 10: 3 hechos, 6 fallados (3, 5 a 9), 1 pendiente (hoy) → 10 aplicables.
    expect(resumenHabitoMes(h, diasDelMes(HOY), HOY)).toEqual({ hechos: 3, aplicables: 10 });
  });
});

describe('parsearHoras', () => {
  it('acepta coma o punto decimal', () => {
    expect(parsearHoras('7,5')).toBe(7.5);
    expect(parsearHoras('7.5')).toBe(7.5);
    expect(parsearHoras(' 8 ')).toBe(8);
  });

  it('redondea a media hora', () => {
    expect(parsearHoras('7.3')).toBe(7.5);
    expect(parsearHoras('7.2')).toBe(7);
  });

  it('rechaza vacío, texto y valores fuera de 0 a 24', () => {
    expect(parsearHoras('')).toBeNull();
    expect(parsearHoras('   ')).toBeNull();
    expect(parsearHoras('abc')).toBeNull();
    expect(parsearHoras('-1')).toBeNull();
    expect(parsearHoras('25')).toBeNull();
    expect(parsearHoras('0')).toBe(0);
    expect(parsearHoras('24')).toBe(24);
  });
});

describe('serieMes', () => {
  it('arma un punto por día y deja null lo que no se cargó', () => {
    const seguimiento: Record<string, FSSeguimientoDia> = {
      '2026-11-02': { id: '2026-11-02', sueno: 7.5, animo: 4 },
    };
    const serie = serieMes(diasDelMes(HOY), seguimiento);
    expect(serie).toHaveLength(30);
    expect(serie[0]).toEqual({ dia: 1, sueno: null, animo: null });
    expect(serie[1]).toEqual({ dia: 2, sueno: 7.5, animo: 4 });
  });
});
