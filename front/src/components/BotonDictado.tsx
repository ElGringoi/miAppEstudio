import { useEffect } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { cn } from '../lib/utils';
import { dictadoDisponible, useDictado } from '../hooks/useDictado';
import { formatoDuracion } from '../utils/dictado';

interface Props {
  /** Recibe el texto transcripto; quien lo usa lo agrega al campo (ver unirDictado). */
  onTexto: (texto: string) => void;
  /** Muestra "Dictar" al lado del ícono (para filas de etiqueta con lugar). */
  conTexto?: boolean;
  className?: string;
}

/**
 * Botón de micrófono: un toque empieza a grabar, otro detiene y transcribe.
 * Mientras graba muestra el tiempo; Escape descarta la grabación.
 * Si el navegador no puede grabar audio, no se muestra.
 */
export function BotonDictado({ onTexto, conTexto = false, className }: Props) {
  const { estado, segundos, error, empezar, detener, cancelar, limpiarError } = useDictado(onTexto);

  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(limpiarError, 6000);
    return () => window.clearTimeout(t);
  }, [error, limpiarError]);

  if (!dictadoDisponible()) return null;

  const grabando = estado === 'grabando';
  const transcribiendo = estado === 'transcribiendo';
  const ocupado = estado === 'pidiendo' || transcribiendo;
  const etiqueta = grabando
    ? `Detener y transcribir (${formatoDuracion(segundos)})`
    : transcribiendo ? 'Transcribiendo…' : 'Dictar por voz';

  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      <button
        type="button"
        onClick={grabando ? detener : () => void empezar()}
        onKeyDown={e => { if (e.key === 'Escape' && grabando) { e.preventDefault(); cancelar(); } }}
        disabled={ocupado}
        aria-label={etiqueta}
        title={etiqueta}
        aria-pressed={grabando}
        className={cn(
          'inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait',
          grabando
            ? 'bg-error-container text-on-error-container'
            : 'text-on-surface-variant hover:bg-surface-container-high hover:text-primary',
          transcribiendo && 'text-primary',
        )}
      >
        {grabando ? (
          <>
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-error opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-error" />
            </span>
            <span className="font-label tabular-nums">{formatoDuracion(segundos)}</span>
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          </>
        ) : ocupado ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {conTexto && transcribiendo && <span>Transcribiendo…</span>}
          </>
        ) : (
          <>
            <Mic className="h-4 w-4" aria-hidden="true" />
            {conTexto && <span>Dictar</span>}
          </>
        )}
      </button>
      {error && (
        <span role="status" className="absolute right-0 top-full z-20 mt-1 w-max max-w-[16rem] rounded-lg bg-surface-container-highest px-3 py-2 text-xs font-medium text-on-surface shadow-lg">
          {error}
        </span>
      )}
    </span>
  );
}
