import type { ReactNode } from 'react';
import type { DeporteId } from '../../server/diario/tipos';

// ─── Firestore types ──────────────────────────────────────────────────────────

export type FSStatKey = 'fuerza' | 'salud' | 'inteligencia' | 'agilidad' | 'carisma' | 'fe';
export interface LevelUpEvent { stat: FSStatKey; oldLevel: number; newLevel: number; xp: number; }
export type FSStatsDoc = Record<FSStatKey, { xp: number }>;
export type HabitRecurrence = 'daily' | 'weekdays' | 'once_week' | 'weekly';
// xpPorFecha: XP que dio cada fecha marcada, para que desmarcar reste lo mismo (ver calcToggleHabito).
export type FSHabito  = { id: string; nombre: string; stat: FSStatKey; fechaCompletado: string | null; xpValue?: number; recurrence?: HabitRecurrence; diasSemana?: number[]; completedDates?: string[]; xpPorFecha?: Record<string, number> };
// detalle: qué es; origen: de dónde vino (ej. "WhatsApp con Agustín"). Los suele cargar el Segundo Cerebro.
export type FSEvento  = { id: string; titulo: string; hora?: string; fecha: string; detalle?: string; origen?: string; grupoId?: string };
export type MisionPrioridad = 'baja' | 'media' | 'alta' | 'urgente';
export type FSMision  = {
  id: string; titulo: string; completada: boolean; parentId: string | null; orden: number;
  prioridad?: MisionPrioridad; tags?: string[];
  descripcion?: string;
  prerequisitos?: string[];
  costoMonto?: number;
  costoMoneda?: Moneda;
};
export type FSTarea   = { id: string; titulo: string; hora?: string; recurrence: 'once' | 'daily' | 'weekly'; weekday?: number; date?: string; color: string; completedDates: string[]; detalle?: string; origen?: string };
export type GCalEvent = { id: string; summary?: string; start: { dateTime?: string; date?: string }; end: { dateTime?: string; date?: string } };
export type SetLog = { peso: number; reps: number; done: boolean };
export type FSEjercicio = { id: string; nombre: string; series?: number; reps?: string; notas?: string; mediaUrl?: string; lastCompletedDate: string | null; restTimerSecs?: number; setsLog?: SetLog[] };
export type FSRutina    = { id: string; nombre: string; diasSemana: number[]; ejercicios: FSEjercicio[]; orden: number; semana?: number; progresoDias?: number; descripcion?: string; version?: string };
export type EstadoLibro = 'leyendo' | 'leido' | 'pendiente';
export type FSCapitulo  = { id: string; numero: number; titulo?: string; leido: boolean; notas?: string };
export type FSLibro     = { id: string; titulo: string; autor?: string; estado: EstadoLibro; capitulos: FSCapitulo[]; xpPorCapitulo: number };
export type TipoMaterial = 'nota' | 'video' | 'enlace';
export type FSMaterial  = { id: string; tipo: TipoMaterial; titulo: string; contenido?: string; url?: string };
export type FSTareaFac  = { id: string; titulo: string; fecha?: string; completada: boolean };
export type FSExamen    = { id: string; titulo: string; fecha?: string; nota?: number; notaMax: number };
export type FSMateria   = { id: string; nombre: string; color: string; materiales: FSMaterial[]; tareas: FSTareaFac[]; examenes: FSExamen[] };
export type EntradaArea = 'projects' | 'areas' | 'resources' | 'archive';
export type FSEntradaDiario = {
  id:         string;
  fecha:      string;
  titulo?:    string;
  contenido:  string;
  tags?:      string[];
  area?:      EntradaArea;
  links?:     string[];
  updatedAt?: string;
};

// Seguimiento diario (sueño y ánimo). Doc con id = fecha (YYYY-MM-DD) en usuarios/{uid}/seguimiento. Ver ADR-0008.
export type AnimoNivel = 1 | 2 | 3 | 4 | 5;
export type FSSeguimientoDia = { id: string; sueno?: number; animo?: AnimoNivel };

// ─── Segundo Cerebro: personas y grupos ──────────────────────────────────────

export type PendienteDireccion = 'le_debo' | 'me_debe';
export type FSPendiente = {
  id:          string;
  descripcion: string;
  direccion:   PendienteDireccion;
  monto?:      number;      // opcional: puede ser un favor, no plata
  moneda?:     Moneda;
  fecha?:      string;      // YYYY-MM-DD
  saldado:     boolean;
  saldadoEn?:  string;
};

export type TipoFechaClave = 'cumple' | 'aniversario' | 'otro';
export type FSFechaClave = {
  id:     string;
  titulo: string;
  tipo:   TipoFechaClave;
  fecha:  string;           // YYYY-MM-DD
  anual:  boolean;          // se repite todos los años
};

export type TipoSpark = 'pasion' | 'pregunta';
export type FSSpark = {
  id:        string;
  tipo:      TipoSpark;     // 'pasion' = temas compartidos, 'pregunta' = pregunta clave de saludo
  contenido: string;
};

export type TipoConexion = 'visita' | 'llamada' | 'mensaje' | 'encuentro';
export type FSConexion = {
  id:    string;
  fecha: string;            // YYYY-MM-DD
  tipo:  TipoConexion;
  notas?: string;
};

// Tipo de relación editable por el usuario (Familia, Primo, Mejor amigo…)
export type FSRelacion = { id: string; label: string; icon: string; color: string };

export type FSPersona = {
  id:              string;
  nombre:          string;
  apodo?:          string;
  avatar?:         string;  // emoji — no hay storage de imágenes
  relacion?:       string;  // id de una FSRelacion o texto libre
  comoLaConoci?:   string;
  dondeLaConoci?:  string;
  telefono?:       string;
  email?:          string;
  notas?:          string;  // markdown libre
  tags?:           string[];
  pendientes?:     FSPendiente[];
  fechasClave?:    FSFechaClave[];
  sparks?:         FSSpark[];      // Temas de conversación y preguntas clave
  conexiones?:     FSConexion[];   // Historial de últimos contactos
  links?:          string[];  // ids de FSEntradaDiario
  grupos?:         string[];  // ids de FSGrupo — FUENTE DE VERDAD de la membresía
  ultimoContacto?: string;    // gancho XP Carisma — todavía sin usar
  xpOtorgado?:     number;    // gancho XP Carisma — anti doble-conteo
  perfil?:         FSPerfilPersona; // ficha completa; la llena el agente (n8n) y el radar se edita a mano
  createdAt?:      string;
  updatedAt?:      string;
};

// ─── Ficha completa de persona ───────────────────────────────────────────────
// Contrato para el agente en docs/PERFIL_PERSONA_AGENTE.md. Cada dato dice de
// dónde salió y qué tan seguro es. Salud, religión, política, documento y
// ciclo nunca se guardan (utils/fichaPersona.ts los descarta igual).

export type ConfianzaDato = 'alta' | 'media' | 'baja';

export type CapaPerfil =
  | 'identidad' | 'vida' | 'gustos' | 'habilidades' | 'personalidad'
  | 'relacion' | 'afecto' | 'red' | 'historia' | 'proximos';

export type FSDatoPerfil = {
  campo:      string;          // ej: "Trabajo", "Comida favorita"
  valor:      string;
  confianza:  ConfianzaDato;
  fuente?:    string;          // ej: "WhatsApp · 3 mar 2026"
};

export type RadarPersonaKey = 'carisma' | 'inteligencia' | 'economia' | 'etica' | 'energia';

export type TendenciaAfecto = 'sube' | 'baja' | 'igual';

export type FSPerfilPersona = {
  datos?:  Partial<Record<CapaPerfil, FSDatoPerfil[]>>;
  radar?:  Partial<Record<RadarPersonaKey, number>>;   // 0 a 10
  afecto?: { puntaje: number; tipo?: string; tendencia?: TendenciaAfecto; motivo?: string }; // puntaje 0 a 100
  actualizadoEn?: string;      // ISO, lo pone el agente
};

export type FSGrupo = {
  id:               string;
  nombre:           string;
  icono?:           string;   // emoji
  color?:           string;   // hex, como FSTarea.color
  descripcion?:     string;
  notas?:           string;   // markdown propio del grupo
  tags?:            string[];
  pendientes?:      FSPendiente[];
  fechasClave?:     FSFechaClave[];
  links?:           string[];
  ultimoEncuentro?: string;   // gancho XP Carisma
  xpOtorgado?:      number;
  createdAt?:       string;
  updatedAt?:       string;
};
// ─── Inbox del Segundo Cerebro ───────────────────────────────────────────────
// Lo que entra sin clasificar: capturas rápidas propias, y lo que escribe el
// agente externo (mensajes recientes, mails de Gmail). Contrato para el agente
// en docs/INBOX_AGENTE.md — si cambia este tipo, actualizar ese archivo.

export type InboxOrigen  = 'manual' | 'agente' | 'gmail';
export type InboxDestino = 'nota' | 'idea' | 'tarea' | 'mision' | 'persona' | 'grupo';
export type FSInboxItem = {
  id:             string;
  texto:          string;
  titulo?:        string;
  origen:         InboxOrigen;
  remitente?:     string;
  url?:           string;
  recibidoEn:     string;        // ISO 8601 con hora
  procesado?:     boolean;
  procesadoComo?: InboxDestino;
  procesadoEn?:   string;
  // Opcionales: el agente los pone si el mensaje menciona un día (YYYY-MM-DD, HH:MM).
  fechaSugerida?: string;
  horaSugerida?:  string;
};

export type FSObjetivoCHA   = { id: string; titulo: string; completado: boolean; orden: number };
export type Moneda = 'ARS' | 'USD' | 'EUR' | 'BRL' | 'CLP' | 'UYU';
export type FSTransaccion   = { id: string; descripcion: string; monto: number; tipo: 'ingreso' | 'gasto'; categoria: string; fecha: string; moneda?: Moneda };
export type FSSueldoMeta    = { id: string; mes: string; montoEsperado: number; moneda: Moneda };
export type FSPresupuesto   = { id: string; mes: string; categoria: string; monto: number; moneda: Moneda };
export type FSMetaAhorro    = { id: string; nombre: string; icono?: string; montoObjetivo: number; montoActual: number; moneda: Moneda; fechaLimite?: string };
export type FSRoca          = { id: string; titulo: string; descripcion?: string; progreso: number; meta: number; linkedTareaIds?: string[]; linkedMisionIds?: string[]; semana: string };
export type LogroId =
  | 'primera_quest' | 'racha_7' | 'racha_30' | 'nivel_5' | 'nivel_10'
  | 'primer_libro' | 'primer_examen' | 'todos_hoy' | 'xp_100_dia';
export type FSLogro = { id: LogroId; fecha: string };
export type DiarioReaction = 'like' | 'dislike';
export type FSDiarioPrefs = {
  reactions:         Record<string, DiarioReaction>;
  tagScores:         Record<string, number>;
  guardados?:        Record<string, ArticuloGuardado>;
  deportes?:         DeporteId[];
  equipos?:          string[];
  edicionTerminada?: string;   // YYYY-MM-DD de la última edición terminada
};
// Copia mínima de una nota guardada: el pool de la edición cambia cada día.
export type ArticuloGuardado = {
  id:         string;
  titulo:     string;
  bajada:     string;
  url:        string;
  fuente:     string;
  imagen?:    string;
  fecha:      string;
  tags:       string[];
  guardadoEn: string;
};
export type {
  ArticuloEdicion, EdicionDiaria, SeccionId, DeporteId, Competidor, EncuentroDeportivo, DeportesEdicion,
} from '../../server/diario/tipos';

// ─── UI types ─────────────────────────────────────────────────────────────────

export type TabId = 'dashboard' | 'calendar' | 'gym' | 'attributes' | 'habits' | 'missions' | 'billetera' | 'settings' | 'diario' | 'cerebro';
export interface Stat { name: string; value: number; max: number; level: number; icon: ReactNode; color: string; description: string; shortName: string; }
export interface Habit { id: string; name: string; stat: FSStatKey; icon: ReactNode; completed: boolean; activeToday: boolean; attribute: string; xpValue: number; recurrence: HabitRecurrence; diasSemana: number[]; }
export interface MissionNode {
  id: string; title: string; type: 'epic' | 'milestone' | 'task'; progress: number;
  children?: MissionNode[];
  prioridad?: MisionPrioridad;
  descripcion?: string;
  prerequisitos?: string[];
  costoMonto?: number;
  costoMoneda?: Moneda;
  bloqueada?: boolean;
}
export interface Task { id: string; title: string; time: string; color: string; completed: boolean; recurrence: 'once' | 'daily' | 'weekly'; weekday?: number; date?: string; completedDates: string[]; detalle?: string; origen?: string; }

// ─── Segundo Cerebro: Chat types ──────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  de: 'user' | 'ia';
  texto: string;
  timestamp: string;
  imagenUrl?: string;     // para fase 2: multimodal
}

export interface ContextoCerebro {
  notas?: FSEntradaDiario[];
  // Solo los campos que el hook envía al backend (ver extraerContexto)
  personas?: Pick<FSPersona, 'nombre' | 'tags' | 'notas' | 'ultimoContacto'>[];
  grupos?: Pick<FSGrupo, 'nombre' | 'tags' | 'notas'>[];
}
