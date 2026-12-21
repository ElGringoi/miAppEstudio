import { describe, expect, it } from 'vitest';
import { activoEl, resumir } from './resumen.js';

describe('resumir', () => {
  it('cuenta hechos y activos por día, sin nombres', () => {
    const r = resumir(
      [
        { recurrence: 'daily', completedDates: ['2026-12-21', '2026-12-20'] },
        { recurrence: 'weekdays', completedDates: [] },
        { recurrence: 'once_week', completedDates: ['2026-12-21'] },
      ],
      [{ progreso: 2, meta: 4, semana: '2026-12' }, { progreso: 9, meta: 3, semana: '2026-12' }, { progreso: 1, meta: 1, semana: '2026-11' }],
      '2026-12-21', // lunes
    );
    expect(r.habitos.dias).toHaveLength(30);
    expect(r.habitos.activosHoy).toBe(2);
    expect(r.habitos.hechosHoy).toBe(1);
    expect(r.habitos.dias[28]).toEqual({ fecha: '2026-12-20', activos: 1, hechos: 1 }); // domingo
    expect(r.rocas).toEqual({ cantidad: 2, progreso: 5, meta: 7 });
    expect(JSON.stringify(r)).not.toMatch(/nombre|titulo/);
  });

  it('respeta los días de los hábitos semanales', () => {
    expect(activoEl({ recurrence: 'weekly', diasSemana: [1] }, '2026-12-21')).toBe(true);
    expect(activoEl({ recurrence: 'weekly', diasSemana: [2] }, '2026-12-21')).toBe(false);
  });

  it('sin datos devuelve ceros', () => {
    const r = resumir([], [], '2026-12-21');
    expect(r.habitos.hechosHoy).toBe(0);
    expect(r.rocas).toEqual({ cantidad: 0, progreso: 0, meta: 0 });
  });
});
