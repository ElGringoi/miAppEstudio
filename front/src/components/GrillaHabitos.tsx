import { Check, Minus, X } from 'lucide-react';
import type { FSHabito } from '../types';
import { cn } from '../lib/utils';
import { hoyLocal } from '../utils/fecha';
import { diasDelMes, estadoHabitoDia, resumenHabitoMes, type EstadoCelda } from '../utils/seguimiento';

interface GrillaHabitosProps {
  habitos: FSHabito[];
  /** Marca o desmarca el hábito de hoy (la celda de hoy es la única que se toca). */
  onToggleHoy: (id: string) => void;
}

const ETIQUETA: Record<EstadoCelda, string> = {
  hecho: 'Hecho',
  fallado: 'No hecho',
  pendiente: 'Pendiente',
  futuro: 'Día que todavía no llegó',
  no_aplica: 'No aplica',
};

const NOMBRE_MES = (anio: number, mes: number) =>
  new Date(anio, mes - 1, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });

export function GrillaHabitos({ habitos, onToggleHoy }: GrillaHabitosProps) {
  const hoy = hoyLocal();
  const dias = diasDelMes(hoy);
  const [anio, mes] = hoy.split('-').map(Number);
  const titulo = NOMBRE_MES(anio, mes);
  const tituloCapitalizado = titulo.charAt(0).toUpperCase() + titulo.slice(1);

  if (habitos.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-on-surface-variant">
        Todavía no tenés hábitos para seguir. Creá una Quest y aparece acá.
      </p>
    );
  }

  return (
    <div>
      <p className="mb-3 text-sm font-bold text-on-surface">{tituloCapitalizado}</p>
      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-0 text-xs">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-surface-container-low px-2 py-1 text-left font-label text-on-surface-variant">
                Hábito
              </th>
              {dias.map(dia => {
                const n = Number(dia.slice(8));
                const esHoy = dia === hoy;
                return (
                  <th
                    key={dia}
                    scope="col"
                    aria-current={esHoy ? 'date' : undefined}
                    className={cn(
                      'min-w-11 px-0 py-1 text-center font-label tabular-nums',
                      esHoy ? 'font-bold text-primary' : 'text-on-surface-variant',
                      dia > hoy && 'opacity-40',
                    )}
                  >
                    {n}
                  </th>
                );
              })}
              <th scope="col" className="px-2 py-1 text-right font-label text-on-surface-variant">Mes</th>
            </tr>
          </thead>
          <tbody>
            {habitos.map(h => {
              const resumen = resumenHabitoMes(h, dias, hoy);
              return (
                <tr key={h.id}>
                  <th
                    scope="row"
                    className="sticky left-0 z-10 max-w-40 truncate bg-surface-container-low px-2 text-left font-bold text-on-surface"
                  >
                    {h.nombre}
                  </th>
                  {dias.map(dia => {
                    const estado = estadoHabitoDia(h, dia, hoy);
                    const esHoy = dia === hoy;
                    const icono = <CeldaIcono estado={estado} />;
                    const etiqueta = ETIQUETA[estado];

                    // Solo hoy se puede tocar: el resto del mes es historial.
                    if (esHoy && (estado === 'hecho' || estado === 'pendiente')) {
                      return (
                        <td key={dia} className="p-0">
                          <button
                            type="button"
                            onClick={() => onToggleHoy(h.id)}
                            aria-label={`${h.nombre}, hoy: ${etiqueta}. Tocá para cambiarlo`}
                            className="flex min-h-11 w-11 items-center justify-center rounded-lg bg-surface-container-high transition-colors hover:bg-surface-container-highest"
                          >
                            {icono}
                          </button>
                        </td>
                      );
                    }

                    return (
                      <td key={dia} className="p-0">
                        <div
                          role="img"
                          aria-label={`${h.nombre}, ${dia}: ${etiqueta}`}
                          className="flex min-h-11 w-11 items-center justify-center"
                        >
                          {icono}
                        </div>
                      </td>
                    );
                  })}
                  <td className="px-2 text-right font-label tabular-nums text-on-surface-variant">
                    {resumen.hechos}/{resumen.aplicables}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap gap-4 text-[11px] font-bold text-on-surface-variant">
        <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-secondary" strokeWidth={3} /> Hecho</span>
        <span className="flex items-center gap-1.5"><X className="h-3.5 w-3.5 text-error" strokeWidth={3} /> No hecho</span>
        <span className="flex items-center gap-1.5"><Minus className="h-3.5 w-3.5 text-outline" /> No aplica</span>
      </div>
    </div>
  );
}

function CeldaIcono({ estado }: { estado: EstadoCelda }) {
  switch (estado) {
    case 'hecho':
      return <Check className="h-5 w-5 text-secondary" strokeWidth={3} aria-hidden="true" />;
    case 'fallado':
      return <X className="h-4 w-4 text-error" strokeWidth={3} aria-hidden="true" />;
    case 'pendiente':
      return <span className="h-4 w-4 rounded-full border-2 border-primary" aria-hidden="true" />;
    case 'no_aplica':
      return <Minus className="h-3 w-3 text-outline-variant" aria-hidden="true" />;
    case 'futuro':
      return null;
  }
}
