// Ficha completa de una persona: "Perfil de un vistazo" (radar + afecto) y las
// 10 capas con fuente y confianza de cada dato. Presentacional: la lógica vive
// en utils/fichaPersona.ts.

import { useMemo } from 'react';
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { ConfianzaDato, FSDatoPerfil, FSGrupo, FSPersona, FSRelacion, TendenciaAfecto } from '../types';
import { CAPAS, armarFicha, radarPersona, limitar } from '../utils/fichaPersona';
import { cn } from '../lib/utils';

const CONF: Record<ConfianzaDato, { label: string; punto: string; texto: string }> = {
  alta:  { label: 'Alta',  punto: 'bg-secondary', texto: 'text-secondary' },
  media: { label: 'Media', punto: 'bg-warning',   texto: 'text-warning' },
  baja:  { label: 'Baja',  punto: 'bg-error',     texto: 'text-error' },
};

const TENDENCIA: Record<TendenciaAfecto, { label: string; Icono: typeof TrendingUp; clase: string }> = {
  sube:  { label: 'Subiendo', Icono: TrendingUp,   clase: 'text-secondary' },
  baja:  { label: 'Bajando',  Icono: TrendingDown, clase: 'text-error' },
  igual: { label: 'Estable',  Icono: Minus,        clase: 'text-on-surface-variant' },
};

const card = 'rounded-2xl bg-surface-container-low p-4 shadow-sm';
const titulo = 'flex items-center gap-2 font-label text-xs font-bold uppercase tracking-wider text-on-surface-variant';

interface Props {
  persona:    FSPersona;
  grupos:     FSGrupo[];
  relaciones: FSRelacion[];
}

export function FichaPersona({ persona, grupos, relaciones }: Props) {
  const ficha = useMemo(() => armarFicha(persona, grupos, relaciones), [persona, grupos, relaciones]);
  const radar = useMemo(() => radarPersona(persona), [persona]);
  const afecto = persona.perfil?.afecto;

  return (
    <div className="space-y-4">
      {/* PERFIL DE UN VISTAZO */}
      <section className={card} aria-label="Perfil de un vistazo">
        <p className={titulo}>✦ Perfil de un vistazo</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
          {radar ? (
            <div className="h-56 w-full" role="img"
              aria-label={radar.map(r => `${r.eje} ${r.valor} de 10`).join(', ')}>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radar}>
                  <PolarGrid stroke="#313540" />
                  <PolarAngleAxis dataKey="eje"
                    tick={{ fill: '#c2c6d6', fontSize: 11, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }} />
                  <PolarRadiusAxis domain={[0, 10]} tick={false} axisLine={false} tickCount={6} />
                  <Radar dataKey="valor" stroke="#adc6ff" fill="#4d8eff" fillOpacity={0.35} strokeWidth={2}
                    dot={{ r: 3, fill: '#adc6ff' }} isAnimationActive animationDuration={600} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Vacio texto="Sin puntajes todavía. Cargalos en Editar (carisma, inteligencia, economía, ética, energía)." />
          )}

          {radar && (
            <ul className="grid grid-cols-5 gap-1 sm:grid-cols-1 sm:gap-1.5 sm:min-w-36">
              {radar.map(r => (
                <li key={r.eje} className="flex flex-col items-center sm:flex-row sm:justify-between sm:gap-3 rounded-lg bg-surface-container px-2 py-1.5">
                  <span className="text-[11px] sm:text-xs text-on-surface-variant" title={r.eje}><span className="sm:hidden">{r.corto}</span><span className="hidden sm:inline">{r.eje}</span></span>
                  <span className="font-label tabular-nums text-sm font-bold text-on-surface">{r.valor}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <Leyenda />

      {/* LAS 10 CAPAS */}
      <div className="grid gap-3 lg:grid-cols-2">
        {CAPAS.map(c => {
          const datos = ficha[c.id];
          const esAfecto = c.id === 'afecto';
          const vacia = datos.length === 0 && !(esAfecto && afecto);
          return (
            <section key={c.id} className={card} aria-label={c.titulo}>
              <p className={titulo}><span aria-hidden>{c.icono}</span> {c.titulo}</p>
              <div className="mt-2 space-y-2">
                {esAfecto && afecto && <AfectoResumen {...afecto} />}
                {datos.map((d, i) => <Dato key={`${d.campo}-${i}`} dato={d} />)}
                {vacia && <Vacio texto={c.vacio} />}
              </div>
            </section>
          );
        })}
      </div>

      {persona.perfil?.actualizadoEn && (
        <p className="text-center text-[11px] text-on-surface-variant">
          Ficha actualizada por el agente: {persona.perfil.actualizadoEn.slice(0, 10)}
        </p>
      )}
    </div>
  );
}

function Dato({ dato }: { dato: FSDatoPerfil }) {
  const c = CONF[dato.confianza];
  return (
    <div className="flex gap-2.5">
      <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', c.punto)} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold text-on-surface-variant">{dato.campo}</p>
        <p className="text-sm text-on-surface break-words">
          {dato.valor}{dato.confianza === 'baja' && <span className="text-error"> (?)</span>}
        </p>
        <p className="text-[10px] text-on-surface-variant/80">
          <span className={cn('font-label font-bold', c.texto)}>{c.label}</span>
          {dato.fuente && <> · {dato.fuente}</>}
        </p>
      </div>
    </div>
  );
}

function AfectoResumen({ puntaje, tipo, tendencia, motivo }: { puntaje: number; tipo?: string; tendencia?: TendenciaAfecto; motivo?: string }) {
  const p = Math.round(limitar(puntaje, 0, 100));
  const t = tendencia ? TENDENCIA[tendencia] : null;
  return (
    <div className="rounded-xl bg-surface-container p-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-label tabular-nums text-2xl font-black text-on-surface">{p}<span className="text-sm text-on-surface-variant">/100</span></span>
        {t && (
          <span className={cn('flex items-center gap-1 text-xs font-semibold', t.clase)}>
            <t.Icono className="h-3.5 w-3.5" /> {t.label}
          </span>
        )}
      </div>
      <div className="mt-2 h-2 rounded-full bg-surface-container-highest" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-tertiary" style={{ width: `${p}%` }} />
      </div>
      {tipo && <p className="mt-2 text-sm font-semibold text-on-surface">{tipo}</p>}
      {motivo && <p className="text-xs text-on-surface-variant">{motivo}</p>}
    </div>
  );
}

function Leyenda() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[11px] text-on-surface-variant">
      <span>Confianza del dato:</span>
      {(Object.keys(CONF) as ConfianzaDato[]).map(k => (
        <span key={k} className="flex items-center gap-1.5">
          <span className={cn('h-2 w-2 rounded-full', CONF[k].punto)} aria-hidden /> {CONF[k].label}
        </span>
      ))}
    </div>
  );
}

function Vacio({ texto }: { texto: string }) {
  return (
    <p className="rounded-lg border border-dashed border-outline/40 px-3 py-2 text-xs text-on-surface-variant">
      Sin datos todavía. <span className="opacity-80">{texto}</span>
    </p>
  );
}
