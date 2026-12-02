import { useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { AnimoNivel, FSSeguimientoDia } from '../types';
import { cn } from '../lib/utils';
import { hoyLocal } from '../utils/fecha';
import {
  ANIMOS, ANIMO_LABEL, SUENO_MAX, diasDelMes, parsearHoras, serieMes,
} from '../utils/seguimiento';

interface SeguimientoDiarioProps {
  seguimiento: Record<string, FSSeguimientoDia | undefined>;
  onGuardar: (fecha: string, patch: Partial<Pick<FSSeguimientoDia, 'sueno' | 'animo'>>) => Promise<void>;
}

// Hex fijos para Recharts, alineados con los tokens de index.css.
const COLOR_SUENO = '#adc6ff';  // primary
const COLOR_ANIMO = '#ddb7ff';  // tertiary
const COLOR_GRILLA = '#424754'; // outline-variant
const COLOR_EJE = '#c2c6d6';    // on-surface-variant

const TOOLTIP_ESTILO = {
  background: '#262a35',
  border: 'none',
  borderRadius: 8,
  fontSize: 12,
  color: '#dfe2f1',
};

export function SeguimientoDiario({ seguimiento, onGuardar }: SeguimientoDiarioProps) {
  const hoy = hoyLocal();
  const dias = diasDelMes(hoy);
  const diasCargables = dias.filter(d => d <= hoy);

  const [fecha, setFecha] = useState(hoy);
  const [errorSueno, setErrorSueno] = useState(false);
  const actual = seguimiento[fecha];
  const serie = serieMes(dias, seguimiento);
  const hayDatos = serie.some(p => p.sueno !== null || p.animo !== null);

  function guardarSueno(texto: string) {
    if (texto.trim() === '') return; // un blur vacío no borra nada
    const horas = parsearHoras(texto);
    if (horas === null) {
      setErrorSueno(true);
      return;
    }
    setErrorSueno(false);
    void onGuardar(fecha, { sueno: horas });
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h4 className="text-xs font-black uppercase tracking-widest text-on-surface-variant">Sueño y ánimo</h4>
        <label className="flex items-center gap-2 text-xs font-bold text-on-surface-variant">
          Día
          <select
            value={fecha}
            onChange={e => { setFecha(e.target.value); setErrorSueno(false); }}
            className="min-h-11 rounded-xl bg-surface-container-high px-3 text-sm text-on-surface outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {diasCargables.map(d => (
              <option key={d} value={d}>{Number(d.slice(8))}{d === hoy ? ' (hoy)' : ''}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-3xl bg-surface-container-low p-6 space-y-4">
          <label htmlFor="sueno-horas" className="block text-sm font-bold text-on-surface">
            Horas de sueño del día
          </label>
          <div className="flex items-center gap-3">
            <input
              key={fecha}
              id="sueno-horas"
              type="text"
              inputMode="decimal"
              defaultValue={actual?.sueno !== undefined ? String(actual.sueno).replace('.', ',') : ''}
              placeholder="Ej: 7,5"
              aria-invalid={errorSueno}
              aria-describedby={errorSueno ? 'sueno-error' : undefined}
              onBlur={e => guardarSueno(e.currentTarget.value)}
              onKeyDown={e => { if (e.key === 'Enter') guardarSueno(e.currentTarget.value); }}
              className={cn(
                'min-h-11 w-32 rounded-xl bg-surface-container-high px-3 font-label text-lg tabular-nums text-on-surface outline-none focus-visible:ring-2 focus-visible:ring-primary',
                errorSueno && 'ring-2 ring-error',
              )}
            />
            <span className="text-sm text-on-surface-variant">horas</span>
          </div>
          {errorSueno && (
            <p id="sueno-error" className="text-xs font-bold text-error">
              Poné un número entre 0 y {SUENO_MAX}.
            </p>
          )}
        </div>

        <div className="rounded-3xl bg-surface-container-low p-6 space-y-4">
          <p className="text-sm font-bold text-on-surface">¿Cómo estuvo el ánimo?</p>
          <div role="group" aria-label="Ánimo del día" className="grid grid-cols-5 gap-2">
            {ANIMOS.map(a => {
              const activo = actual?.animo === a.nivel;
              return (
                <button
                  key={a.nivel}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => void onGuardar(fecha, { animo: a.nivel as AnimoNivel })}
                  className={cn(
                    'min-h-11 rounded-xl px-1 text-[11px] font-bold leading-tight transition-colors',
                    activo
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest',
                  )}
                >
                  {a.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {!hayDatos && (
        <p className="text-sm text-on-surface-variant">
          Todavía no cargaste sueño ni ánimo este mes. Elegí un día y completá lo que quieras.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-3xl bg-surface-container-low p-6">
          <p className="mb-3 text-xs font-black uppercase tracking-widest text-on-surface-variant">Sueño (horas)</p>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={serie} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={COLOR_GRILLA} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="dia" tick={{ fill: COLOR_EJE, fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
              <YAxis domain={[0, 'auto']} tick={{ fill: COLOR_EJE, fontSize: 11 }} tickLine={false} axisLine={false} width={28} />
              <Tooltip
                contentStyle={TOOLTIP_ESTILO}
                labelFormatter={(dia) => `Día ${dia}`}
                formatter={(v) => [typeof v === 'number' ? `${v} h` : v, 'Sueño']}
              />
              <Line type="monotone" dataKey="sueno" stroke={COLOR_SUENO} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-3xl bg-surface-container-low p-6">
          <p className="mb-3 text-xs font-black uppercase tracking-widest text-on-surface-variant">Ánimo</p>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={serie} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={COLOR_GRILLA} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="dia" tick={{ fill: COLOR_EJE, fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
              <YAxis
                domain={[1, 5]}
                ticks={[1, 2, 3, 4, 5]}
                tickFormatter={(v: number) => ANIMO_LABEL[v as AnimoNivel] ?? ''}
                tick={{ fill: COLOR_EJE, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={72}
              />
              <Tooltip
                contentStyle={TOOLTIP_ESTILO}
                labelFormatter={(dia) => `Día ${dia}`}
                formatter={(v) => [typeof v === 'number' ? ANIMO_LABEL[v as AnimoNivel] : v, 'Ánimo']}
              />
              <Line type="monotone" dataKey="animo" stroke={COLOR_ANIMO} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
