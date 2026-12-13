import { useState } from 'react';
import type { FSEntradaDiario, FSPersona, FSGrupo, FSRelacion, FSInboxItem, InboxDestino } from '../types';
import { MessageCircle } from 'lucide-react';
import { cn } from '../lib/utils';
import { CEREBRO_SECCIONES } from '../utils/constants';
import { CerebroNotas } from './CerebroNotas';
import { CerebroPersonas } from './CerebroPersonas';
import { CerebroGrupos } from './CerebroGrupos';
import { CerebroChat } from './CerebroChat';
import { CerebroInbox } from './CerebroInbox';
import { CerebroHoy } from './CerebroHoy';

// Las tres pestañas visibles, más dos vistas que se abren desde adentro:
// el chat (botón "Preguntale a tu cerebro") y el inbox (desde la tarjeta
// "Sin clasificar" de Hoy). El programa del servidor clasifica lo que entra,
// así que el inbox ya no es una pestaña: solo se usa para revisar lo trabado.
type Seccion = typeof CEREBRO_SECCIONES[number]['id'] | 'chat' | 'inbox';
type VistaPersonas = 'personas' | 'grupos';

interface SegundoCerebroProps {
  entradas:        FSEntradaDiario[];
  onSave:          (data: Omit<FSEntradaDiario, 'id'>, id?: string) => Promise<void>;
  onDelete:        (id: string) => Promise<void>;
  personas:        FSPersona[];
  grupos:          FSGrupo[];
  onSavePersona:   (data: Omit<FSPersona, 'id'>, id?: string) => Promise<void>;
  onDeletePersona: (id: string) => Promise<void>;
  onSaveGrupo:     (data: Omit<FSGrupo, 'id'>, id?: string) => Promise<void>;
  onDeleteGrupo:   (id: string) => Promise<void>;
  onSetMiembros:   (grupoId: string, personaIds: string[]) => Promise<void>;
  onPatchPersona:  (id: string, campos: Pick<FSPersona, 'pendientes' | 'fechasClave'>) => Promise<void>;
  onPatchGrupo:    (id: string, campos: Pick<FSGrupo, 'pendientes' | 'fechasClave'>) => Promise<void>;
  onRenombrarTag:  (viejo: string, nuevo: string | null) => Promise<void>;
  relaciones:      FSRelacion[];
  onGuardarRelaciones: (lista: FSRelacion[]) => Promise<void>;
  inbox:           FSInboxItem[];
  onCapturarInbox: (texto: string) => Promise<void>;
  onProcesarInbox: (item: FSInboxItem, destino: InboxDestino, opts: { titulo: string; texto: string; fecha?: string; targetId?: string }) => Promise<void>;
  onBorrarInbox:   (id: string) => Promise<void>;
}

/**
 * Shell del Segundo Cerebro: solo sabe qué sección está activa y reparte props.
 *
 * Cada sección se monta y desmonta al cambiar de pill, así que su estado
 * (selección, edición, showRight) se resetea solo. Eso es deliberado: si no,
 * al volver a Notas desde Personas en mobile aterrizarías en un detalle vacío
 * con la lista escondida.
 */
export function SegundoCerebro(props: SegundoCerebroProps) {
  const [seccion, setSeccion] = useState<Seccion>('hoy');
  const [vistaPersonas, setVistaPersonas] = useState<VistaPersonas>('personas');

  const pill = (activo: boolean) => cn(
    'shrink-0 min-h-9 px-3 py-1.5 rounded-lg text-xs font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
    activo
      ? 'bg-primary-container text-on-primary-container'
      : 'text-on-surface-variant hover:bg-surface-container-high'
  );

  // La franja va adentro del contenedor de cada sección: la altura de la caja
  // es fija (calc(100vh - 11rem)) y si la franja quedara afuera se pasaría del
  // viewport, con scroll doble en mobile.
  const header = (
    <div className="shrink-0 border-b border-outline-variant">
      <div className="flex items-center gap-1 p-2 overflow-x-auto">
        <nav aria-label="Secciones del Cerebro" className="flex gap-1">
          {CEREBRO_SECCIONES.map(s => (
            <button key={s.id}
              onClick={() => setSeccion(s.id)}
              aria-current={seccion === s.id ? 'page' : undefined}
              className={pill(seccion === s.id)}
            >{s.label}</button>
          ))}
        </nav>
        <button
          onClick={() => setSeccion(seccion === 'chat' ? 'hoy' : 'chat')}
          aria-pressed={seccion === 'chat'}
          className={cn(
            'ml-auto shrink-0 flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
            seccion === 'chat'
              ? 'bg-primary-container text-on-primary-container'
              : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
          )}
        >
          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Preguntale a tu cerebro</span>
          <span className="sm:hidden">Preguntar</span>
        </button>
      </div>
      {seccion === 'personas' && (
        <div role="group" aria-label="Ver personas o grupos" className="flex gap-1 px-2 pb-2">
          {(['personas', 'grupos'] as const).map(v => (
            <button key={v}
              onClick={() => setVistaPersonas(v)}
              aria-pressed={vistaPersonas === v}
              className={pill(vistaPersonas === v)}
            >{v === 'personas' ? 'Personas' : 'Grupos'}</button>
          ))}
        </div>
      )}
      {seccion === 'inbox' && (
        <p className="px-4 pb-2 text-xs text-on-surface-variant">
          Mensajes que el programa no pudo clasificar. Asignalos a mano o borralos.
        </p>
      )}
    </div>
  );

  if (seccion === 'hoy') return (
    <CerebroHoy
      header={header}
      personas={props.personas}
      grupos={props.grupos}
      inbox={props.inbox}
      relaciones={props.relaciones}
      onRevisar={() => setSeccion('inbox')}
      onCapturar={props.onCapturarInbox}
    />
  );

  if (seccion === 'personas' && vistaPersonas === 'personas') return (
    <CerebroPersonas
      header={header}
      personas={props.personas}
      grupos={props.grupos}
      entradas={props.entradas}
      onSave={props.onSavePersona}
      onDelete={props.onDeletePersona}
      onPatch={props.onPatchPersona}
      relaciones={props.relaciones}
      onGuardarRelaciones={props.onGuardarRelaciones}
    />
  );

  if (seccion === 'personas') return (
    <CerebroGrupos
      header={header}
      grupos={props.grupos}
      personas={props.personas}
      entradas={props.entradas}
      onSave={props.onSaveGrupo}
      onDelete={props.onDeleteGrupo}
      onSetMiembros={props.onSetMiembros}
      onPatch={props.onPatchGrupo}
    />
  );

  if (seccion === 'inbox') return (
    <CerebroInbox
      header={header}
      inbox={props.inbox}
      personas={props.personas}
      grupos={props.grupos}
      onCapturar={props.onCapturarInbox}
      onProcesar={props.onProcesarInbox}
      onBorrar={props.onBorrarInbox}
    />
  );

  if (seccion === 'chat') return (
    <CerebroChat
      header={header}
      entradas={props.entradas}
      personas={props.personas}
      grupos={props.grupos}
    />
  );

  return (
    <CerebroNotas
      header={header}
      entradas={props.entradas}
      personas={props.personas}
      grupos={props.grupos}
      onSave={props.onSave}
      onDelete={props.onDelete}
      onRenombrarTag={props.onRenombrarTag}
    />
  );
}
