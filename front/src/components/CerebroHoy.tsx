import { useMemo, type ReactNode } from 'react';
import type { FSGrupo, FSInboxItem, FSPersona, FSRelacion } from '../types';
import { hoyLocal } from '../utils/fecha';
import { fmtMonto, saldoPendientes } from '../utils/helpers';
import { armarHoy, HOY_MINUTOS_TRABADO, type PendienteHoy } from '../utils/hoy';

/**
 * Pestaña Hoy del Segundo Cerebro: lo que conviene mirar hoy, armado con lo que
 * ya cargó el programa o vos. Solo dibuja; las reglas están en utils/hoy.ts.
 * Cada tarjeta se esconde si está vacía.
 */
export function CerebroHoy({ header, personas, grupos, inbox, relaciones, onRevisar }: {
  header:     ReactNode;
  personas:   FSPersona[];
  grupos:     FSGrupo[];
  inbox:      FSInboxItem[];
  relaciones: FSRelacion[];
  onRevisar:  () => void;
}) {
  const hoy = hoyLocal();
  const resumen = useMemo(
    () => armarHoy({ personas, grupos, inbox, relaciones, hoy, ahora: new Date() }),
    [personas, grupos, inbox, relaciones, hoy]
  );
  const { fechas, pendientes, frios, sinClasificar } = resumen;
  const vacio = !fechas.length && !pendientes.length && !frios.length && !sinClasificar.length;

  return (
    <div
      className="flex flex-col rounded-2xl overflow-hidden border border-outline-variant bg-surface-container-lowest"
      style={{ height: 'calc(100vh - 11rem)', minHeight: '520px' }}
    >
      {header}
      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {vacio ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <p className="text-base font-bold text-on-surface">Nada urgente hoy</p>
            <p className="max-w-sm text-sm text-on-surface-variant">
              Cuando se acerque una fecha, quede algo pendiente con alguien o pase tiempo sin hablar con una persona, aparece acá.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
            <div className="space-y-4">
              {fechas.length > 0 && (
                <Tarjeta titulo="Esta semana" pista="fechas clave">
                  {fechas.map(f => (
                    <Fila key={f.id} dato={cuando(f.iso, f.dias)} tono="text-tertiary">
                      {f.titulo} · {f.dueno.nombre}
                    </Fila>
                  ))}
                </Tarjeta>
              )}
              {pendientes.length > 0 && (
                <Tarjeta titulo="Pendientes con personas" pista={saldoTexto(pendientes)}>
                  {pendientes.map(p => (
                    <Fila key={`${p.dueno.id}-${p.pendiente.id}`}
                      dato={datoPendiente(p)}
                      tono={p.pendiente.direccion === 'le_debo' ? 'text-warning' : 'text-info'}
                    >
                      {textoPendiente(p)}
                    </Fila>
                  ))}
                </Tarjeta>
              )}
            </div>
            <div className="space-y-4">
              {frios.length > 0 && (
                <Tarjeta titulo="Hace tiempo que no hablás con" pista="contactos fríos">
                  {frios.map(f => (
                    <Fila key={f.persona.id} dato={`${f.dias} días`} tono="text-on-surface-variant">
                      {f.persona.apodo || f.persona.nombre}
                    </Fila>
                  ))}
                </Tarjeta>
              )}
              {sinClasificar.length > 0 && (
                <Tarjeta titulo="Sin clasificar" pista={`más de ${HOY_MINUTOS_TRABADO} minutos`} pistaTono="text-warning">
                  <div className="flex min-h-11 items-center gap-3 rounded-xl bg-surface-container-high px-3 py-2">
                    <p className="flex-1 text-sm text-on-surface">
                      {sinClasificar.length === 1
                        ? 'Un mensaje no se pudo clasificar'
                        : `${sinClasificar.length} mensajes no se pudieron clasificar`}
                    </p>
                    <button
                      onClick={onRevisar}
                      className="min-h-11 rounded-full bg-surface-container px-4 text-sm font-bold text-warning outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      Revisar
                    </button>
                  </div>
                </Tarjeta>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Tarjeta({ titulo, pista, pistaTono, children }: {
  titulo:     string;
  pista?:     string;
  pistaTono?: string;
  children:   ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-3xl bg-surface-container p-5">
      <div className="flex items-baseline gap-2">
        <h4 className="flex-1 text-base font-bold text-on-surface">{titulo}</h4>
        {pista && <span className={`text-xs ${pistaTono ?? 'text-on-surface-variant'}`}>{pista}</span>}
      </div>
      <ul className="space-y-2">{children}</ul>
    </section>
  );
}

function Fila({ dato, tono, children }: { dato?: string; tono: string; children: ReactNode }) {
  return (
    <li className="flex min-h-11 items-center gap-3 rounded-xl bg-surface-container-high px-3 py-2">
      <span className="flex-1 text-sm text-on-surface">{children}</span>
      {dato && <span className={`shrink-0 text-xs font-bold ${tono}`}>{dato}</span>}
    </li>
  );
}

const fechaCorta = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('es-AR', opts).replace('.', '');

function cuando(iso: string, dias: number): string {
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'mañana';
  return fechaCorta(iso, { weekday: 'short', day: 'numeric' });
}

function textoPendiente({ pendiente: p, dueno }: PendienteHoy): string {
  return p.direccion === 'le_debo'
    ? `Le debés a ${dueno.nombre}: ${p.descripcion}`
    : `${dueno.nombre} te debe: ${p.descripcion}`;
}

function datoPendiente({ pendiente: p }: PendienteHoy): string | undefined {
  if (Number.isFinite(p.monto)) return fmtMonto(p.monto as number, p.moneda);
  return p.fecha ? `desde ${fechaCorta(p.fecha, { day: 'numeric', month: 'short' })}` : undefined;
}

/** "Debés $ 15.000 · Te deben US$ 20", sumado por moneda. Vacío si solo hay favores. */
function saldoTexto(pendientes: PendienteHoy[]): string {
  const saldo = saldoPendientes(pendientes.map(p => p.pendiente));
  return Object.entries(saldo)
    .filter(([, n]) => n !== 0)
    .map(([moneda, n]) => (n < 0 ? `Debés ${fmtMonto(-n, moneda)}` : `Te deben ${fmtMonto(n, moneda)}`))
    .join(' · ');
}
