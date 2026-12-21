import { useCallback, useEffect, useState, useMemo, useRef, type ReactNode } from 'react';
import {
  LayoutDashboard, Calendar as CalendarIcon, Zap, Settings,
  Check, CheckCircle2, Plus, Target, Sword, Flame, Dumbbell,
  ChevronRight, Bell, Search, Trophy, Menu, Pencil,
  Repeat, CalendarDays, LogOut, Trash2, X, Utensils,
  Wallet, TrendingUp, TrendingDown, Download, Newspaper, Brain,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis,
  BarChart, Bar, Tooltip, Cell,
} from 'recharts';
import {
  format, addDays, startOfWeek, eachDayOfInterval,
  isSameDay, isToday, getDay,
} from 'date-fns';
import {
  onAuthStateChanged, signInWithPopup, signOut, GoogleAuthProvider,
  reauthenticateWithPopup,
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import type { FirestoreError, WriteBatch } from 'firebase/firestore';
import {
  collection, doc, increment, onSnapshot, setDoc,
  updateDoc, addDoc, deleteDoc, writeBatch, runTransaction, deleteField,
  terminate, clearIndexedDbPersistence,
} from 'firebase/firestore';
import { auth, db } from './lib/firebase';
import type {
  FSStatKey, FSStatsDoc, FSHabito, FSEvento, FSMision, FSTarea,
  GCalEvent, FSEjercicio, FSRutina, EstadoLibro, FSCapitulo, FSLibro,
  TipoMaterial, FSMaterial, FSTareaFac, FSExamen, FSMateria,
  FSEntradaDiario, FSObjetivoCHA, FSPersona, FSGrupo, FSRelacion, FSInboxItem, InboxDestino, FSTransaccion, Habit, Task, HabitRecurrence, TabId, Moneda, LevelUpEvent, MisionPrioridad, SetLog, FSRoca,
  DiarioReaction, FSDiarioPrefs, FSSueldoMeta, FSPresupuesto, FSMetaAhorro,
  ArticuloEdicion, ArticuloGuardado, DeporteId, EdicionDiaria,
} from './types';
import { SegundoCerebro } from './components/SegundoCerebro';
import { getMuscles } from './utils/muscleMap';
import { HabitHeatmap } from './components/HabitHeatmap';
import { Modal, ModalHeader } from './components/Modal';
import { GymHeader } from './components/GymHeader';
import { GymSessionHero } from './components/GymSessionHero';
import { GymRestTimer } from './components/GymRestTimer';
import { GymProgrammedRoutine } from './components/GymProgrammedRoutine';
import { GymExerciseList } from './components/GymExerciseList';
import { GymWeeklyRoutines } from './components/GymWeeklyRoutines';
import confetti from 'canvas-confetti';

const DEFAULT_TASK_COLOR = '#3b82f6';
import { HOY, getToday, FS_KEYS, STAT_META, DIAS_CORTO, DIAS_LETRA, ESTADO_LIBRO_META, MATERIAL_ICON, CATEGORIAS_GASTO, CATEGORIAS_INGRESO, CLASS_META, RANK_META, RELACION_META, MONEDA_META, PRIORIDAD_META, APP_VERSION } from './utils/constants';
import { xpLevel, statsFromDoc, buildTree, youtubeEmbedUrl, isHabitActiveToday, isHabitDoneToday, habitRecurrenceLabel, calcStreak, calcMainLevel, rankFromLevel, assignClass, calcXpPerDay, streakMultiplier, calcXpBySource, mesAnterior, calcToggleHabito, planBorrarMision, misionesCompletas, filtrarMisiones, descendientesDe, ancestrosDe, prerequisitosProhibidos } from './utils/helpers';
import { isoDe, sumarDias } from './utils/fecha';
import { ProgressBar } from './components/ProgressBar';
import { MisionCard } from './components/MisionCard';
import { CapituloRow } from './components/CapituloRow';
import { DiarioEdicion } from './components/DiarioEdicion';
import {
  aGuardado, edicionDeRespaldo, elegirEdicion, hoyArgentina, leerEdicionCache,
  MAX_GUARDADOS, pedirEdicion,
} from './utils/edicion';
import { MissionNodeComp } from './components/MissionNodeComp';
import { ExpandToggle, DetalleOrigenPanel } from './components/DetalleOrigen';
import { LoginScreen } from './components/LoginScreen';
import { ErrorCarga } from './components/ErrorCarga';
import { CierreDia } from './components/CierreDia';
import { BitacoraWidget } from './components/BitacoraWidget';
import { RocasWidget } from './components/RocasWidget';
import { GrillaHabitos } from './components/GrillaHabitos';
import { SeguimientoDiario } from './components/SeguimientoDiario';
import type { FSSeguimientoDia } from './types';
import { BotonDictado } from './components/BotonDictado';
import { unirDictado } from './utils/dictado';
import { FotoPerfilEditor } from './components/FotoPerfilEditor';
import { fotoAMostrar, fotoValida } from './utils/fotoPerfil';

// ─── App ──────────────────────────────────────────────────────────────────────

// ─── Constantes de módulo (no recrear en cada render) ────────────────────────

// Listeners de Firestore que tienen que responder antes de mostrar la app.
const TOTAL_LISTENERS = 21;

const NAV: { id: TabId; icon: ReactNode; label: string }[] = [
  { id: 'dashboard',  icon: <LayoutDashboard className="w-5 h-5" />, label: 'Dashboard'  },
  { id: 'calendar',   icon: <CalendarIcon     className="w-5 h-5" />, label: 'Calendario' },
  { id: 'gym',        icon: <Dumbbell         className="w-5 h-5" />, label: 'Gym'        },
  { id: 'attributes', icon: <Sword            className="w-5 h-5" />, label: 'Atributos'  },
  { id: 'habits',     icon: <Zap              className="w-5 h-5" />, label: 'Quests'     },
  { id: 'missions',   icon: <Target           className="w-5 h-5" />, label: 'Misiones'   },
  { id: 'billetera',  icon: <Wallet           className="w-5 h-5" />, label: 'Billetera'  },
  { id: 'diario',    icon: <Newspaper        className="w-5 h-5" />, label: 'Diario'     },
  { id: 'cerebro',   icon: <Brain            className="w-5 h-5" />, label: 'Cerebro'    },
  { id: 'settings',   icon: <Settings         className="w-5 h-5" />, label: 'Ajustes'    },
];

const PAGE_TITLE: Record<string, string> = {
  dashboard: 'Dashboard', calendar: 'Calendario', gym: 'Gym',
  attributes: 'Atributos', habits: 'Quests', missions: 'Misiones',
  billetera: 'Billetera', diario: 'El Questflow', cerebro: 'Segundo Cerebro', settings: 'Ajustes',
};

function getPageSub(firstName: string): Record<string, string> {
  return {
    dashboard: `¡Buenas, ${firstName}! Metele pata 👋`,
    calendar: 'Tu agenda de batallas',
    gym: 'Entrenamiento y alimentación',
    attributes: 'El poder de tu personaje',
    habits: 'Tus quests de todos los días',
    missions: 'Tus objetivos, paso a paso',
    billetera: 'Controlá tus ingresos y gastos',
    diario: 'Tu diario personal de progreso',
    cerebro: 'Notas, ideas, personas y grupos',
    settings: 'Configurá tu personaje',
  };
}

export default function App() {
  const [user, setUser]           = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  // Cada carga (uid + reintento) tiene su clave; dataReady y errorCarga valen para la carga actual.
  const [reintentoCarga, setReintentoCarga] = useState(0);
  const [cargaLista,     setCargaLista]     = useState<string | null>(null);
  const [errorCargaEstado, setErrorCargaEstado] = useState<{ clave: string; coleccion: string; codigo: string } | null>(null);
  const claveCarga = `${user?.uid ?? ''}:${reintentoCarga}`;
  const dataReady  = cargaLista === claveCarga;
  const errorCarga = errorCargaEstado?.clave === claveCarga ? errorCargaEstado : null;
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  // Firestore raw state
  const [fsStats,    setFsStats]    = useState<FSStatsDoc | null>(null);
  const [fsHabitos,  setFsHabitos]  = useState<FSHabito[]>([]);
  const [fsEventos,  setFsEventos]  = useState<FSEvento[]>([]);
  const [fsMisiones, setFsMisiones] = useState<FSMision[]>([]);
  const [fsTareas,   setFsTareas]   = useState<FSTarea[]>([]);

  // UI state
  const [tab,         setTab]         = useState<TabId>('dashboard');
  // En celular arranca cerrado: abierto tapa toda la pantalla
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 768);
  const [selDate,     setSelDate]     = useState(new Date());

  const [attrStat, setAttrStat] = useState<FSStatKey>('fuerza');

  // Google Calendar state
  // Token guardado en sessionStorage (no persiste entre sesiones por seguridad)
  const [gcalToken,  setGcalToken]  = useState<string | null>(() => {
    const token = sessionStorage.getItem('gcal_token');
    const exp   = parseInt(sessionStorage.getItem('gcal_token_exp') || '0');
    return token && exp > Date.now() ? token : null;
  });
  const [gcalEvents, setGcalEvents] = useState<GCalEvent[]>([]);

  // Rutinas state
  const [fsRutinas,      setFsRutinas]      = useState<FSRutina[]>([]);
  const [gymInnerTab,    setGymInnerTab]    = useState<'entreno' | 'comida'>('entreno');
  const [gymRestTimer,   setGymRestTimer]   = useState(0); // milisegundos
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- sin UI desde el rediseño de Gym (#31); se reconecta en el roadmap (Gym: crear, editar y borrar)
  const [targetRutinaId,    setTargetRutinaId]    = useState<string | null>(null);
  const [targetEjercicioId, setTargetEjercicioId] = useState<string | null>(null);

  const [editingHabitXp, setEditingHabitXp] = useState<string | null>(null);

  // Inteligencia — Biblioteca
  const [fsLibros,      setFsLibros]      = useState<FSLibro[]>([]);
  const [expandedLibro, setExpandedLibro] = useState<string | null>(null);
  const [intTab,        setIntTab]        = useState<'biblioteca' | 'facultad'>('biblioteca');

  // Inteligencia — Facultad
  const [fsMaterias,      setFsMaterias]      = useState<FSMateria[]>([]);
  const [selectedMateria, setSelectedMateria] = useState<string | null>(null);
  const [matSubTab,       setMatSubTab]       = useState<'materiales' | 'tareas' | 'examenes'>('materiales');
  const [targetMateriaId, setTargetMateriaId] = useState<string | null>(null);

  // Transacciones
  const [fsTransacciones,  setFsTransacciones]  = useState<FSTransaccion[]>([]);
  const [showTxModal,      setShowTxModal]      = useState(false);
  const [editingTxId,      setEditingTxId]      = useState<string | null>(null);
  const [txMesFilter,      setTxMesFilter]      = useState(HOY.slice(0, 7));
  const [txForm,           setTxForm]           = useState({ descripcion: '', monto: '', tipo: 'gasto' as 'ingreso' | 'gasto', categoria: '', fecha: HOY, moneda: 'ARS' as Moneda });

  // Sueldo
  const [fsSueldosMeta,    setFsSueldosMeta]    = useState<FSSueldoMeta[]>([]);
  const [showSueldoModal,  setShowSueldoModal]  = useState(false);
  const [sueldoForm,       setSueldoForm]       = useState({ montoEsperado: '', moneda: 'ARS' as Moneda });

  // Presupuestos
  const [fsPresupuestos,   setFsPresupuestos]   = useState<FSPresupuesto[]>([]);
  const [showPresupModal,  setShowPresupModal]  = useState(false);
  const [editingPresupId,  setEditingPresupId]  = useState<string | null>(null);
  const [presupForm,       setPresupForm]       = useState({ categoria: '', monto: '', moneda: 'ARS' as Moneda });
  const [copiandoPresup,   setCopiandoPresup]   = useState(false);

  // Metas de ahorro
  const [fsMetas,          setFsMetas]          = useState<FSMetaAhorro[]>([]);
  const [showMetaModal,    setShowMetaModal]    = useState(false);
  const [editingMetaId,    setEditingMetaId]    = useState<string | null>(null);
  const [metaForm,         setMetaForm]         = useState({ nombre: '', icono: '🎯', montoObjetivo: '', moneda: 'ARS' as Moneda, fechaLimite: '' });
  const [showAportarModal, setShowAportarModal] = useState(false);
  const [aportarMetaId,    setAportarMetaId]   = useState<string | null>(null);
  const [aportarMonto,     setAportarMonto]    = useState('');

  // Evolución financiera
  const [evolucionMoneda,  setEvolucionMoneda]  = useState<Moneda>('ARS');
  const [evolucionMeses,   setEvolucionMeses]   = useState<6 | 12>(6);

  // Carisma — Diario + Objetivos
  const [fsDiario,          setFsDiario]          = useState<FSEntradaDiario[]>([]);
  const [fsObjetivosCHA,    setFsObjetivosCHA]    = useState<FSObjetivoCHA[]>([]);
  const [fsDiarioPrefs,     setFsDiarioPrefs]     = useState<FSDiarioPrefs>({ reactions: {}, tagScores: {} });
  // Diario: edición del día (caché local primero, después la red) y páginas leídas
  const [edicion,           setEdicion]           = useState<EdicionDiaria | null>(() => leerEdicionCache());
  const [edicionError,      setEdicionError]      = useState(false);
  const [diarioVisitadas,   setDiarioVisitadas]   = useState<{ fecha: string; paginas: string[] }>({ fecha: '', paginas: [] });
  const [fsPersonas,        setFsPersonas]        = useState<FSPersona[]>([]);
  const [fsGrupos,          setFsGrupos]          = useState<FSGrupo[]>([]);
  const [fsInbox,           setFsInbox]           = useState<FSInboxItem[]>([]);
  const [fsRelaciones,      setFsRelaciones]      = useState<FSRelacion[]>(RELACION_META);
  const [fsFotoPerfil,      setFsFotoPerfil]      = useState<string | null>(null);
  const [fsRocas,           setFsRocas]           = useState<FSRoca[]>([]);
  const [fsSeguimiento,     setFsSeguimiento]     = useState<FSSeguimientoDia[]>([]);

  // ── Nuevas mejoras ────────────────────────────────────────────────────────
  const [showNotifications, setShowNotifications] = useState(false);
  const [levelUpEvent,     setLevelUpEvent]     = useState<LevelUpEvent | null>(null);
  const prevMainLevel = useRef<number | null>(null);
  const pendingOps    = useRef<Set<string>>(new Set());

  // Dashboard
  const [todayFocus, setTodayFocus] = useState<string>(() => localStorage.getItem(`focus_${HOY}`) ?? '');

  // Habits
  const [filterHabitStat,  setFilterHabitStat]  = useState<FSStatKey | 'all'>('all');
  const [analyticsRange,   setAnalyticsRange]   = useState<7 | 30 | 90>(7);

  // Missions
  const [missionSearch,     setMissionSearch]     = useState('');
  // Settings
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState<string>('');

  // Confirm modal
  const [confirmModal, setConfirmModal] = useState<{ msg: string; onOk: () => void } | null>(null);
  function showConfirm(msg: string, onOk: () => void) { setConfirmModal({ msg, onOk }); }

  // Cierre del día
  const [showCierreDia, setShowCierreDia] = useState(false);

  // Modal state
  const [modal, setModal] = useState<'habit' | 'task' | 'evento' | 'rutina' | 'ejercicio' | 'libro' | 'materia' | 'material' | 'tareaFac' | 'examen' | 'entrada_diario' | 'mision' | null>(null);
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editingMisionId, setEditingMisionId] = useState<string | null>(null);
  const [misionForm, setMisionForm] = useState({
    titulo: '', descripcion: '', parentId: '' as string,
    prioridad: '' as MisionPrioridad | '',
    prerequisitos: [] as string[],
    costoMonto: '', costoMoneda: 'ARS' as Moneda,
  });
  const [habitForm,      setHabitForm]      = useState({ nombre: '', stat: 'fuerza' as FSStatKey, recurrence: 'daily' as HabitRecurrence, diasSemana: [] as number[] });
  const [taskForm,     setTaskForm]     = useState({ titulo: '', hora: '', recurrence: 'once' as FSTarea['recurrence'], weekday: 1, date: HOY, color: DEFAULT_TASK_COLOR, detalle: '', origen: '' });
  // grupoId e inboxId solo se llenan al agendar desde un mensaje de WhatsApp (ver agendarDesdeInbox).
  const eventoVacio = { titulo: '', hora: '', fecha: HOY, detalle: '', origen: '', grupoId: '', inboxId: '' };
  const [eventoForm,   setEventoForm]   = useState(eventoVacio);
  // Tarea/evento expandido en el calendario para ver detalle y origen
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [rutinaForm,   setRutinaForm]   = useState({ nombre: '', diasSemana: [] as number[] });
  const [ejercicioForm, setEjercicioForm] = useState({ nombre: '', series: 3, reps: '8-12', notas: '', mediaUrl: '' });
  const [libroForm,     setLibroForm]     = useState({ titulo: '', autor: '', estado: 'pendiente' as EstadoLibro, totalCapitulos: 10, xpPorCapitulo: 5 });
  const [materiaForm,   setMateriaForm]   = useState({ nombre: '', color: '#6366f1' });
  const [materialForm,  setMaterialForm]  = useState({ tipo: 'nota' as TipoMaterial, titulo: '', contenido: '', url: '' });
  const [tareaFacForm,  setTareaFacForm]  = useState({ titulo: '', fecha: '' });
  const [examenForm,        setExamenForm]        = useState({ titulo: '', fecha: '', nota: '', notaMax: '10' });
  const [modalError,    setModalError]    = useState<string | null>(null);

  function showToast(msg: string, ok = false) {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  }

  // Clear modal error when modal type changes
  const [modalAnterior, setModalAnterior] = useState(modal);
  if (modal !== modalAnterior) { setModalAnterior(modal); setModalError(null); }

  // Auth listener
  useEffect(() => onAuthStateChanged(auth, u => {
    setUser(u);
    setAuthLoading(false);
    // Cierre del día: después de las 21:00, una vez por día
    if (u && new Date().getHours() >= 21 && localStorage.getItem(`cierre_dia_${HOY}`) !== 'true') {
      setShowCierreDia(true);
      localStorage.setItem(`cierre_dia_${HOY}`, 'true');
    }
  }), []);

  // HOY se fija al cargar: si la app sigue abierta cuando cambia el día (en
  // Argentina), se recarga para que hábitos, tareas y rachas usen la fecha nueva.
  useEffect(() => {
    const revisarDia = () => {
      if (document.visibilityState === 'visible' && getToday() !== HOY) window.location.reload();
    };
    document.addEventListener('visibilitychange', revisarDia);
    const intervalo = window.setInterval(revisarDia, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', revisarDia);
      window.clearInterval(intervalo);
    };
  }, []);

  // Detector de level-up del personaje principal
  useEffect(() => {
    const current = calcMainLevel(fsStats).level;
    if (prevMainLevel.current !== null && current > prevMainLevel.current) {
      confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
      showToast(`¡Subiste al Nivel ${current}!`, true);
    }
    prevMainLevel.current = current;
  }, [fsStats]);

  // Fetch GCal events when token available
  useEffect(() => {
    if (!gcalToken) return;
    const start = addDays(new Date(), -7);
    const end   = addDays(new Date(), 60);
    const params = new URLSearchParams({
      timeMin: start.toISOString(), timeMax: end.toISOString(),
      singleEvents: 'true', orderBy: 'startTime', maxResults: '500',
    });
    fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, {
      headers: { Authorization: `Bearer ${gcalToken}` },
    }).then(r => {
      if (r.status === 401) {
        setGcalToken(null);
        sessionStorage.removeItem('gcal_token');
        sessionStorage.removeItem('gcal_token_exp');
        return null;
      }
      return r.json();
    }).then(data => { if (data?.items) setGcalEvents(data.items); })
      .catch(err => console.error('GCal fetch error:', err));
  }, [gcalToken]);

  // Firestore listeners
  useEffect(() => {
    if (!user?.uid) return;
    const uid = user.uid;
    const clave = `${uid}:${reintentoCarga}`;
    // Lista cuando cada listener respondió al menos una vez. Se cuentan listeners, no
    // callbacks: uno que dispara dos veces (caché y servidor) no completa el conteo solo.
    const listos = new Set<string>();
    const listo = (k: string) => { listos.add(k); if (listos.size === TOTAL_LISTENERS) setCargaLista(clave); };
    const fallo = (k: string) => (e: FirestoreError) => {
      console.error(`[firestore] ${k}: ${e.code}`, e.message);
      setErrorCargaEstado(prev => (prev?.clave === clave ? prev : { clave, coleccion: k, codigo: e.code }));
    };
    const unsubStats = onSnapshot(doc(db, 'usuarios', uid, 'stats', 'main'), snap => {
      setFsStats(snap.data() as FSStatsDoc ?? null);
      listo('stats');
    }, fallo('stats'));
    const u2  = onSnapshot(collection(db, 'usuarios', uid, 'habitos'),       s => { setFsHabitos(s.docs.map(d => ({ id: d.id, ...d.data() } as FSHabito))); listo('habitos'); }, fallo('habitos'));
    const u3  = onSnapshot(collection(db, 'usuarios', uid, 'eventos'),       s => { setFsEventos(s.docs.map(d => ({ id: d.id, ...d.data() } as FSEvento))); listo('eventos'); }, fallo('eventos'));
    const u4  = onSnapshot(collection(db, 'usuarios', uid, 'misiones'),      s => { setFsMisiones(s.docs.map(d => ({ id: d.id, ...d.data() } as FSMision))); listo('misiones'); }, fallo('misiones'));
    const u5  = onSnapshot(collection(db, 'usuarios', uid, 'tareas'),        s => { setFsTareas(s.docs.map(d => ({ id: d.id, ...d.data() } as FSTarea))); listo('tareas'); }, fallo('tareas'));
    const u6  = onSnapshot(collection(db, 'usuarios', uid, 'rutinas'),       s => { setFsRutinas(s.docs.map(d => ({ id: d.id, ...d.data() } as FSRutina))); listo('rutinas'); }, fallo('rutinas'));
    const u7  = onSnapshot(collection(db, 'usuarios', uid, 'libros'),        s => { setFsLibros(s.docs.map(d => ({ id: d.id, ...d.data() } as FSLibro))); listo('libros'); }, fallo('libros'));
    const u8  = onSnapshot(collection(db, 'usuarios', uid, 'materias'),      s => { setFsMaterias(s.docs.map(d => ({ id: d.id, ...d.data() } as FSMateria))); listo('materias'); }, fallo('materias'));
    const u9  = onSnapshot(collection(db, 'usuarios', uid, 'diario'),        s => { setFsDiario(s.docs.map(d => ({ id: d.id, ...d.data() } as FSEntradaDiario))); listo('diario'); }, fallo('diario'));
    const u10 = onSnapshot(collection(db, 'usuarios', uid, 'objetivos_cha'), s => { setFsObjetivosCHA(s.docs.map(d => ({ id: d.id, ...d.data() } as FSObjetivoCHA))); listo('objetivos_cha'); }, fallo('objetivos_cha'));
    const u11 = onSnapshot(collection(db, 'usuarios', uid, 'transacciones'), s => { setFsTransacciones(s.docs.map(d => ({ id: d.id, ...d.data() } as FSTransaccion))); listo('transacciones'); }, fallo('transacciones'));
    const u12 = onSnapshot(doc(db, 'usuarios', uid, 'diario_prefs', 'main'), snap => {
      // El doc puede haberse creado con un solo campo (por ejemplo, al guardar una nota).
      if (snap.exists()) setFsDiarioPrefs({ reactions: {}, tagScores: {}, ...(snap.data() as Partial<FSDiarioPrefs>) });
      listo('diario_prefs');
    }, fallo('diario_prefs'));
    const u13 = onSnapshot(collection(db, 'usuarios', uid, 'sueldos_meta'),  s => { setFsSueldosMeta(s.docs.map(d => ({ id: d.id, ...d.data() } as FSSueldoMeta))); listo('sueldos_meta'); }, fallo('sueldos_meta'));
    const u14 = onSnapshot(collection(db, 'usuarios', uid, 'presupuestos'),  s => { setFsPresupuestos(s.docs.map(d => ({ id: d.id, ...d.data() } as FSPresupuesto))); listo('presupuestos'); }, fallo('presupuestos'));
    const u15 = onSnapshot(collection(db, 'usuarios', uid, 'metas_ahorro'), s => { setFsMetas(s.docs.map(d => ({ id: d.id, ...d.data() } as FSMetaAhorro))); listo('metas_ahorro'); }, fallo('metas_ahorro'));
    const uRel = onSnapshot(doc(db, 'usuarios', uid, 'cerebro_prefs', 'main'), snap => {
      const lista = snap.data()?.relaciones as FSRelacion[] | undefined;
      setFsRelaciones(lista?.length ? lista : RELACION_META);
      listo('cerebro_prefs');
    }, fallo('cerebro_prefs'));
    const u16 = onSnapshot(collection(db, 'usuarios', uid, 'personas'),     s => { setFsPersonas(s.docs.map(d => ({ id: d.id, ...d.data() } as FSPersona))); listo('personas'); }, fallo('personas'));
    const u17 = onSnapshot(collection(db, 'usuarios', uid, 'grupos'),       s => { setFsGrupos(s.docs.map(d => ({ id: d.id, ...d.data() } as FSGrupo))); listo('grupos'); }, fallo('grupos'));
    const u18 = onSnapshot(collection(db, 'usuarios', uid, 'inbox'),        s => { setFsInbox(s.docs.map(d => ({ id: d.id, ...d.data() } as FSInboxItem))); listo('inbox'); }, fallo('inbox'));
    const u19 = onSnapshot(collection(db, 'usuarios', uid, 'rocas'),        s => { setFsRocas(s.docs.map(d => ({ id: d.id, ...d.data() } as FSRoca))); listo('rocas'); }, fallo('rocas'));
    const u20 = onSnapshot(collection(db, 'usuarios', uid, 'seguimiento'), s => { setFsSeguimiento(s.docs.map(d => ({ id: d.id, ...d.data() } as FSSeguimientoDia))); listo('seguimiento'); }, fallo('seguimiento'));
    // Foto de perfil propia (ADR-0009). No cuenta para la carga: si falla, se usa la de Google.
    const uPerfil = onSnapshot(doc(db, 'usuarios', uid, 'perfil', 'main'),
      snap => { const f: unknown = snap.data()?.foto; setFsFotoPerfil(fotoValida(f) ? f : null); },
      e => console.error(`[firestore] perfil: ${e.code}`, e.message));
    return () => { unsubStats(); uRel(); uPerfil(); u2(); u3(); u4(); u5(); u6(); u7(); u8(); u9(); u10(); u11(); u12(); u13(); u14(); u15(); u16(); u17(); u18(); u19(); u20(); };
  }, [user?.uid, reintentoCarga]);

  // ── Gym Rest Timer ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (gymRestTimer <= 0) return;
    const interval = setInterval(() => {
      setGymRestTimer(t => Math.max(0, t - 100));
    }, 100);
    return () => clearInterval(interval);
  }, [gymRestTimer]);

  // ── Derived ───────────────────────────────────────────────────────────────

  const stats    = useMemo(() => statsFromDoc(fsStats), [fsStats]);
  const missions = useMemo(() => buildTree(fsMisiones), [fsMisiones]);
  // Completas de verdad: una misión con sub-misiones cuenta cuando terminás todas.
  const misionesOk = useMemo(() => misionesCompletas(fsMisiones), [fsMisiones]);
  const maxStatXp = useMemo(() => Math.max(...FS_KEYS.map(k => fsStats?.[k]?.xp ?? 0), 1), [fsStats]);
  const radarData = useMemo(() => FS_KEYS.map(k => ({
    subject: STAT_META[k].shortName,
    A: Math.round(((fsStats?.[k]?.xp ?? 0) / maxStatXp) * 100),
    fullMark: 100,
  })), [fsStats, maxStatXp]);

  const habits: Habit[] = useMemo(() => fsHabitos.map(h => ({
    id: h.id, name: h.nombre, stat: h.stat,
    icon: STAT_META[h.stat]?.icon ?? <Zap className="w-4 h-4" />,
    completed: isHabitDoneToday(h),
    activeToday: isHabitActiveToday(h),
    attribute: STAT_META[h.stat]?.name ?? h.stat,
    xpValue: h.xpValue ?? 20,
    recurrence: h.recurrence ?? 'daily',
    diasSemana: h.diasSemana ?? [],
  })), [fsHabitos]);

  // Diario: al entrar se pide la edición (el CDN la sirve cacheada; así una
  // pestaña que quedó abierta de ayer no muestra la edición vieja).
  useEffect(() => {
    if (tab !== 'diario') return;
    let vigente = true;
    pedirEdicion()
      .then(nueva => {
        if (!vigente) return;
        setEdicion(actual => elegirEdicion(actual, nueva));
        setEdicionError(false);
      })
      .catch(e => {
        console.error('[diario]', e);
        if (vigente) setEdicionError(true);
      });
    return () => { vigente = false; };
  }, [tab]);

  // Sin red ni caché: edición de respaldo con los ensayos del archivo.
  const edicionMostrada = useMemo(
    () => edicion ?? (edicionError ? edicionDeRespaldo(hoyArgentina()) : null),
    [edicion, edicionError],
  );

  const fechaEdicion = edicionMostrada?.fecha ?? '';
  const visitarPaginaDiario = useCallback((pagina: string) => {
    setDiarioVisitadas(v => {
      const paginas = v.fecha === fechaEdicion ? v.paginas : [];
      return paginas.includes(pagina) ? v : { fecha: fechaEdicion, paginas: [...paginas, pagina] };
    });
  }, [fechaEdicion]);

  const todayEventos = useMemo(() => fsEventos.filter(e => e.fecha === HOY), [fsEventos]);

  // Métricas para Cierre del Día
  const cierreDiaMetrics = useMemo(() => {
    const tareasHoy = fsTareas.filter(t => t.completedDates?.includes(HOY)).length;
    const habitosHoy = fsHabitos.filter(h => isHabitDoneToday(h)).length;
    // XP ganado aproximado: suma de XP de hábitos completados hoy
    const xpHoy = fsHabitos
      .filter(h => isHabitDoneToday(h))
      .reduce((sum, h) => sum + (h.xpValue ?? 20), 0);
    return { tareasHoy, habitosHoy, xpHoy };
  }, [fsTareas, fsHabitos]);

  const txStats = useMemo(() => {
    const txMes = fsTransacciones.filter(t => t.fecha.startsWith(txMesFilter));
    const ingresosMes = txMes.filter(t => t.tipo === 'ingreso').reduce((s, t) => s + t.monto, 0);
    const gastosMes   = txMes.filter(t => t.tipo === 'gasto').reduce((s, t) => s + t.monto, 0);

    // Saldo por moneda
    const porMoneda: Record<string, { ingresos: number; gastos: number; saldo: number }> = {};
    for (const t of fsTransacciones) {
      const m = t.moneda ?? 'ARS';
      if (!porMoneda[m]) porMoneda[m] = { ingresos: 0, gastos: 0, saldo: 0 };
      porMoneda[m].saldo += t.tipo === 'ingreso' ? t.monto : -t.monto;
      if (t.tipo === 'ingreso') porMoneda[m].ingresos += t.monto;
      else porMoneda[m].gastos += t.monto;
    }

    // Gráfico por categoría (del mes filtrado)
    const catMap: Record<string, number> = {};
    for (const t of txMes.filter(t => t.tipo === 'gasto')) {
      const cat = t.categoria || '📦 Otro';
      catMap[cat] = (catMap[cat] ?? 0) + t.monto;
    }
    const porCategoria = Object.entries(catMap)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({ name: name.split(' ').slice(1).join(' ') || name, value }));

    const ordenadas = [...fsTransacciones].sort((a, b) => b.fecha.localeCompare(a.fecha));
    return { ingresosMes, gastosMes, porMoneda, porCategoria, ordenadas };
  }, [fsTransacciones, txMesFilter]);

  const sueldoProgress = useMemo(() => {
    return fsSueldosMeta
      .filter(m => m.mes === txMesFilter)
      .map(meta => {
        const cobrado = fsTransacciones
          .filter(t => t.fecha.startsWith(txMesFilter) && t.tipo === 'ingreso' && (t.moneda ?? 'ARS') === meta.moneda && t.categoria === '💰 Sueldo')
          .reduce((s, t) => s + t.monto, 0);
        const pct   = meta.montoEsperado > 0 ? Math.min(100, (cobrado / meta.montoEsperado) * 100) : 0;
        const falta = Math.max(0, meta.montoEsperado - cobrado);
        return { ...meta, cobrado, pct, falta };
      });
  }, [fsSueldosMeta, fsTransacciones, txMesFilter]);

  const presupuestoProgress = useMemo(() => {
    return fsPresupuestos
      .filter(p => p.mes === txMesFilter)
      .map(p => {
        const gastado = fsTransacciones
          .filter(t => t.fecha.startsWith(txMesFilter) && t.tipo === 'gasto' && t.categoria === p.categoria && (t.moneda ?? 'ARS') === p.moneda)
          .reduce((s, t) => s + t.monto, 0);
        const pct  = p.monto > 0 ? (gastado / p.monto) * 100 : 0;
        const sobra = p.monto - gastado;
        return { ...p, gastado, pct, sobra };
      });
  }, [fsPresupuestos, fsTransacciones, txMesFilter]);

  // Para ofrecer "copiar del mes anterior" cuando el mes actual arranca vacío.
  const presupuestosMesPrevio = useMemo(
    () => fsPresupuestos.filter(p => p.mes === mesAnterior(txMesFilter)),
    [fsPresupuestos, txMesFilter]
  );

  const evolucionData = useMemo(() => {
    const now = new Date();
    return Array.from({ length: evolucionMeses }, (_, i) => {
      const d      = new Date(now.getFullYear(), now.getMonth() - (evolucionMeses - 1 - i), 1);
      const mesKey = d.toISOString().slice(0, 7);
      const label  = d.toLocaleDateString('es-AR', { month: 'short', year: '2-digit' });
      const txsMes = fsTransacciones.filter(t => t.fecha.startsWith(mesKey) && (t.moneda ?? 'ARS') === evolucionMoneda);
      return {
        mes:      label,
        ingresos: txsMes.filter(t => t.tipo === 'ingreso').reduce((s, t) => s + t.monto, 0),
        gastos:   txsMes.filter(t => t.tipo === 'gasto').reduce((s, t) => s + t.monto, 0),
      };
    });
  }, [fsTransacciones, evolucionMoneda, evolucionMeses]);

  // Nivel principal, rango y clase
  const mainLevelData = useMemo(() => calcMainLevel(fsStats), [fsStats]);
  const heroRank      = useMemo(() => rankFromLevel(mainLevelData.level), [mainLevelData.level]);
  const heroClass     = useMemo(() => assignClass(fsStats), [fsStats]);

  // XP por día y logros
  const xpPerDay = useMemo(() => calcXpPerDay(fsHabitos, 14), [fsHabitos]);

  // Heatmap data (últimos 365 días)
  const heatmapData = useMemo(() => {
    const counts: Record<string, number> = {};
    fsHabitos.forEach(h => { h.completedDates?.forEach(d => { counts[d] = (counts[d] ?? 0) + 1; }); });
    return Object.entries(counts).map(([date, count]) => ({ date, count }));
  }, [fsHabitos]);

  // Seguimiento (sueño y ánimo) indexado por fecha
  const seguimientoPorFecha = useMemo(
    () => Object.fromEntries(fsSeguimiento.map(s => [s.id, s])),
    [fsSeguimiento],
  );

  // Misiones filtradas para búsqueda
  // Incluye todos los ancestros de cada coincidencia (antes solo el padre, y las
  // coincidencias de 3er nivel o más quedaban fuera del árbol).
  const filteredMisiones = useMemo(() => filtrarMisiones(fsMisiones, missionSearch), [fsMisiones, missionSearch]);
  // Opciones del formulario de misión que no rompen el árbol.
  const padresPosibles = useMemo(() => {
    if (!editingMisionId) return fsMisiones;
    const desc = descendientesDe(fsMisiones, editingMisionId);
    return fsMisiones.filter(m => m.id !== editingMisionId && !desc.has(m.id));
  }, [fsMisiones, editingMisionId]);
  // El padre elegido en el formulario y sus ancestros tampoco: se completan
  // recién cuando se completa esta misión.
  const prerequisitosPosibles = useMemo(() => {
    const prohibidos = editingMisionId ? prerequisitosProhibidos(fsMisiones, editingMisionId) : new Set<string>();
    const padre = misionForm.parentId === 'root' ? '' : misionForm.parentId;
    if (padre) [padre, ...ancestrosDe(fsMisiones, padre)].forEach(id => prohibidos.add(id));
    return fsMisiones.filter(m => !prohibidos.has(m.id));
  }, [fsMisiones, editingMisionId, misionForm.parentId]);

  // Account stats para settings
  const accountStats = useMemo(() => {
    const totalXP = FS_KEYS.reduce((s, k) => s + (fsStats?.[k]?.xp ?? 0), 0);
    const mesStr  = HOY.slice(0, 7);
    const habitosMes = fsHabitos.reduce((s, h) => s + (h.completedDates?.filter(d => d.startsWith(mesStr)).length ?? 0), 0);
    const misionesCompletadas = misionesOk.size;
    const librosTerminados = fsLibros.filter(l => l.estado === 'leido').length;
    return { totalXP, habitosMes, misionesCompletadas, librosTerminados };
  }, [fsStats, fsHabitos, misionesOk, fsLibros]);
  const logrosUnlocked = useMemo(() => {
    const ids: string[] = [];
    if (fsHabitos.some(h => (h.completedDates?.length ?? 0) > 0)) ids.push('primera_quest');
    // Calcular streaks una sola vez para evitar O(n × 365) por logro
    const streaks = fsHabitos.map(h => calcStreak(h.completedDates ?? [], h.recurrence ?? 'daily'));
    if (streaks.some(s => s >= 7))  ids.push('racha_7');
    if (streaks.some(s => s >= 30)) ids.push('racha_30');
    if (Object.values(fsStats ?? {}).some((s: { xp: number }) => xpLevel(s.xp).level >= 5))  ids.push('nivel_5');
    if (Object.values(fsStats ?? {}).some((s: { xp: number }) => xpLevel(s.xp).level >= 10)) ids.push('nivel_10');
    if (fsLibros.some(l => l.estado === 'leido')) ids.push('primer_libro');
    if (fsMaterias.some(m => m.examenes?.some(e => e.nota !== undefined))) ids.push('primer_examen');
    const habitsToday = fsHabitos.filter(h => isHabitActiveToday(h));
    const doneToday   = fsHabitos.filter(h => isHabitDoneToday(h)).length;
    if (habitsToday.length > 0 && doneToday === habitsToday.length) ids.push('todos_hoy');
    return ids;
  }, [fsHabitos, fsStats, fsLibros, fsMaterias]);

  const filterTasks = (d: Date): Task[] => {
    const dStr = isoDe(d);
    return fsTareas
      .filter(t => {
        if (t.recurrence === 'daily') return true;
        if (t.recurrence === 'weekly' && t.weekday === getDay(d)) return true;
        if (t.recurrence === 'once' && t.date === dStr) return true;
        return false;
      })
      .map(t => ({
        id: t.id, title: t.titulo, time: t.hora ?? '',
        color: t.color ?? DEFAULT_TASK_COLOR,
        completed: t.completedDates?.includes(dStr) ?? false,
        recurrence: t.recurrence, weekday: t.weekday, date: t.date,
        completedDates: t.completedDates ?? [],
        detalle: t.detalle, origen: t.origen,
      }));
  };

  const habitsToday  = habits.filter(h => h.activeToday);
  const done         = habitsToday.filter(h => h.completed).length;

  const totalXp                                   = fsStats ? FS_KEYS.reduce((s, k) => s + (fsStats[k]?.xp ?? 0), 0) : 0;
  const { level: heroLevel, xpInLevel, xpForNext: heroXpForNext } = xpLevel(totalXp);
  const initials   = (user?.displayName ?? 'H').split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
  const fotoPerfil = fotoAMostrar(fsFotoPerfil, user?.photoURL);
  const primerNombre = user?.displayName?.split(' ')[0] ?? 'Hero';
  const pageSub    = useMemo(() => getPageSub(primerNombre), [primerNombre]);

  // ── Firestore writes ──────────────────────────────────────────────────────

  // Sueño y ánimo: un doc por fecha. merge para no pisar el otro campo.
  async function guardarSeguimiento(fecha: string, patch: Partial<Pick<FSSeguimientoDia, 'sueno' | 'animo'>>) {
    if (!user?.uid) return;
    try {
      await setDoc(doc(db, 'usuarios', user.uid, 'seguimiento', fecha), patch, { merge: true });
    } catch (e) {
      console.error(e);
      showToast('No se pudo guardar el seguimiento');
    }
  }

  async function toggleHabit(id: string) {
    if (!user?.uid) return;
    const h = fsHabitos.find(x => x.id === id);
    if (!h || !isHabitActiveToday(h)) return;
    // Desmarcar resta exactamente lo que sumó ese día (xpPorFecha), con o sin racha.
    const { yaHecho, completedDates, xpPorFecha, delta, mult } = calcToggleHabito(h);
    const xpFinal = Math.abs(delta);
    try {
      const xpBefore = fsStats?.[h.stat]?.xp ?? 0;
      const oldLevel = xpLevel(xpBefore).level;
      const newLevel = xpLevel(xpBefore + delta).level;

      const batch = writeBatch(db);
      batch.update(doc(db, 'usuarios', user.uid, 'habitos', id), { completedDates, xpPorFecha, fechaCompletado: null });
      batch.set(doc(db, 'usuarios', user.uid, 'stats', 'main'), { [h.stat]: { xp: increment(delta) } }, { merge: true });
      await batch.commit();

      if (!yaHecho) {
        if (newLevel > oldLevel) {
          setLevelUpEvent({ stat: h.stat, oldLevel, newLevel, xp: xpFinal });
          confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 } });
        } else {
          const multLabel = mult > 1 ? ` (×${mult})` : '';
          showToast(`+${xpFinal} XP ${STAT_META[h.stat].shortName}${multLabel}`, true);
        }
      }
    } catch (e) { console.error(e);
      showToast('Error al guardar el hábito');
    }
  }

  async function toggleTask(id: string, d: Date) {
    if (!user?.uid) return;
    const dStr = isoDe(d);
    const t = fsTareas.find(x => x.id === id);
    if (!t) return;
    const prev = t.completedDates ?? [];
    const toggled = prev.includes(dStr) ? prev.filter(x => x !== dStr) : [...prev, dStr];
    const cutoff = sumarDias(getToday(), -90);
    const next = toggled.filter(x => x >= cutoff);
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'tareas', id), { completedDates: next });
    } catch (e) { console.error(e);
      showToast('Error al guardar la tarea');
    }
  }

  function openAddMision(parentId = '') {
    setEditingMisionId(null);
    setMisionForm({ titulo: '', descripcion: '', parentId, prioridad: '', prerequisitos: [], costoMonto: '', costoMoneda: 'ARS' });
    setModal('mision');
  }

  function openEditMision(id: string) {
    const m = fsMisiones.find(x => x.id === id);
    if (!m) return;
    setEditingMisionId(id);
    setMisionForm({
      titulo: m.titulo,
      descripcion: m.descripcion ?? '',
      parentId: m.parentId ?? '',
      prioridad: m.prioridad ?? '',
      prerequisitos: m.prerequisitos ?? [],
      costoMonto: m.costoMonto != null ? String(m.costoMonto) : '',
      costoMoneda: m.costoMoneda ?? 'ARS',
    });
    setModal('mision');
  }

  async function saveMision() {
    if (!user?.uid || !misionForm.titulo.trim()) return;
    const realParent = misionForm.parentId === 'root' || !misionForm.parentId ? null : misionForm.parentId;
    const base = { titulo: misionForm.titulo.trim(), parentId: realParent };
    // Firestore rechaza la escritura entera si algún campo vale undefined, así que
    // los opcionales vacíos van como null y se resuelven según el caso: al crear
    // se omiten, al editar se borran con deleteField() (si se omitieran, updateDoc
    // dejaría el valor viejo y no habría forma de vaciar un campo).
    // Si cambió el padre, puede haber quedado marcado un prerequisito que ya no vale.
    const posibles = new Set(prerequisitosPosibles.map(m => m.id));
    const prereqsValidos = misionForm.prerequisitos.filter(id => posibles.has(id));
    const costo = parseFloat(misionForm.costoMonto);
    const tieneCosto = Number.isFinite(costo) && costo > 0;
    const opcionales = {
      descripcion:   misionForm.descripcion.trim() || null,
      prioridad:     misionForm.prioridad || null,
      prerequisitos: prereqsValidos.length ? prereqsValidos : null,
      costoMonto:    tieneCosto ? costo : null,
      costoMoneda:   tieneCosto ? misionForm.costoMoneda : null,
    };
    try {
      if (editingMisionId) {
        const cambios = Object.fromEntries(
          Object.entries(opcionales).map(([k, v]) => [k, v ?? deleteField()])
        );
        // Si cambió de padre, va al final de sus nuevas hermanas.
        const anterior = fsMisiones.find(m => m.id === editingMisionId);
        const orden = anterior && (anterior.parentId ?? null) !== realParent
          ? { orden: fsMisiones.filter(m => m.parentId === realParent).length }
          : {};
        await updateDoc(doc(db, 'usuarios', user.uid, 'misiones', editingMisionId), { ...base, ...orden, ...cambios });
        showToast('Misión actualizada', true);
      } else {
        const presentes = Object.fromEntries(
          Object.entries(opcionales).filter(([, v]) => v !== null)
        );
        await addDoc(collection(db, 'usuarios', user.uid, 'misiones'), {
          ...base, ...presentes, completada: false,
          orden: fsMisiones.filter(m => m.parentId === realParent).length,
        });
        showToast('Misión agregada', true);
      }
      setModal(null);
    } catch (e) { console.error(e);
      showToast('Error al guardar la misión');
    }
  }

  async function addMission(parentId: string, title: string) {
    if (!user?.uid) return;
    const realParent = parentId === 'root' ? null : parentId;
    try {
      await addDoc(collection(db, 'usuarios', user.uid, 'misiones'), {
        titulo: title, completada: false, parentId: realParent,
        orden: fsMisiones.filter(m => m.parentId === realParent).length,
      });
    } catch (e) { console.error(e);
      showToast('Error al agregar la misión');
    }
  }

  async function toggleMission(id: string) {
    if (!user?.uid) return;
    const m = fsMisiones.find(x => x.id === id);
    if (!m) return;
    // Una misión con sub-misiones no se marca a mano: se completa sola al terminar todas.
    if (fsMisiones.some(x => x.parentId === id)) {
      showToast('Se completa sola cuando terminás sus sub-misiones');
      return;
    }
    if (!m.completada && (m.prerequisitos ?? []).some(pid => !misionesOk.has(pid))) {
      showToast('Completá las misiones prerequisito primero');
      return;
    }
    const nuevaCompletada = !m.completada;
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'misiones', id), { completada: nuevaCompletada });
      if (nuevaCompletada) confetti({ particleCount: 60, spread: 50, origin: { y: 0.6 } });
      if (nuevaCompletada && m.costoMonto && m.costoMonto > 0) {
        const sym = MONEDA_META[m.costoMoneda ?? 'ARS']?.symbol ?? '$';
        showConfirm(
          `¿Registrar gasto de ${sym}${m.costoMonto.toLocaleString('es-AR')} en Treasury por "${m.titulo}"?`,
          async () => {
            await addDoc(collection(db, 'usuarios', user.uid!, 'transacciones'), {
              descripcion: m.titulo, monto: m.costoMonto, tipo: 'gasto',
              categoria: '🎯 Misión', fecha: getToday(), moneda: m.costoMoneda ?? 'ARS',
            });
            showToast('Gasto registrado en Treasury', true);
          }
        );
      } else if (nuevaCompletada) {
        showToast('¡Misión completada!', true);
      }
    } catch (e) {
      console.error(e);
      showToast('Error al actualizar la misión');
    }
  }

  async function deleteMision(id: string) {
    if (!user?.uid) return;
    const uid = user.uid;
    // Se borran también las sub-misiones (si no, quedan huérfanas e invisibles) y se
    // limpian los prerequisitos y rocas que las apuntaban (si no, quedan bloqueadas).
    const plan = planBorrarMision(fsMisiones, id, fsRocas);
    const subMisiones = plan.borrar.length - 1;
    const doDelete = async () => {
      try {
        const ops = [
          ...plan.borrar.map(mid => (b: WriteBatch) => b.delete(doc(db, 'usuarios', uid, 'misiones', mid))),
          ...plan.prerequisitos.map(p => (b: WriteBatch) => b.update(doc(db, 'usuarios', uid, 'misiones', p.id), { prerequisitos: p.prerequisitos })),
          ...plan.rocas.map(r => (b: WriteBatch) => b.update(doc(db, 'usuarios', uid, 'rocas', r.id), { linkedMisionIds: r.linkedMisionIds })),
        ];
        // Un writeBatch admite hasta 500 operaciones: se parte de a 450, como en renombrarTag.
        for (let i = 0; i < ops.length; i += 450) {
          const batch = writeBatch(db);
          ops.slice(i, i + 450).forEach(op => op(batch));
          await batch.commit();
        }
        showToast(subMisiones > 0 ? `Misión y ${subMisiones} sub-misiones eliminadas` : 'Misión eliminada');
      } catch (e) {
        console.error(e);
        showToast('Error al eliminar');
      }
    };
    if (subMisiones > 0) {
      showConfirm(`Se van a borrar también sus ${subMisiones} sub-misiones. ¿Eliminar?`, doDelete);
    } else {
      await doDelete();
    }
  }

  function openEditHabit(id: string) {
    const h = fsHabitos.find(x => x.id === id);
    if (!h) return;
    setEditingHabitId(id);
    setHabitForm({ nombre: h.nombre, stat: h.stat, recurrence: h.recurrence ?? 'daily', diasSemana: h.diasSemana ?? [] });
    setModal('habit');
  }

  async function saveHabit() {
    if (!user?.uid || !habitForm.nombre.trim()) return;
    const data = {
      nombre: habitForm.nombre.trim(),
      stat: habitForm.stat,
      recurrence: habitForm.recurrence,
      diasSemana: habitForm.recurrence === 'weekly' ? habitForm.diasSemana : [],
    };
    try {
      if (editingHabitId) {
        await updateDoc(doc(db, 'usuarios', user.uid, 'habitos', editingHabitId), data);
        setEditingHabitId(null);
      } else {
        await addDoc(collection(db, 'usuarios', user.uid, 'habitos'), { ...data, fechaCompletado: null, completedDates: [] });
      }
      setHabitForm({ nombre: '', stat: 'fuerza', recurrence: 'daily', diasSemana: [] });
      setModal(null);
    } catch (e: unknown) {
      setModalError((e as Error).message ?? 'Error al guardar');
    }
  }

  async function deleteHabit(id: string) {
    if (!user?.uid) return;
    try {
      await deleteDoc(doc(db, 'usuarios', user.uid, 'habitos', id));
    } catch (e) { console.error(e);
      showToast('Error al eliminar el hábito');
    }
  }

  async function updateHabitXp(id: string, xpValue: number) {
    if (!user?.uid || xpValue < 1) return;
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'habitos', id), { xpValue });
    } catch (e) { console.error(e);
      showToast('Error al guardar el XP');
    }
  }

  async function addTask() {
    if (!user?.uid || !taskForm.titulo.trim()) return;
    const data: Omit<FSTarea, 'id'> = {
      titulo: taskForm.titulo.trim(),
      recurrence: taskForm.recurrence,
      color: taskForm.color,
      completedDates: [],
      ...(taskForm.hora ? { hora: taskForm.hora } : {}),
      ...(taskForm.recurrence === 'weekly' ? { weekday: taskForm.weekday } : {}),
      ...(taskForm.recurrence === 'once' ? { date: taskForm.date } : {}),
      ...(taskForm.detalle.trim() ? { detalle: taskForm.detalle.trim() } : {}),
      ...(taskForm.origen.trim() ? { origen: taskForm.origen.trim() } : {}),
    };
    try {
      await addDoc(collection(db, 'usuarios', user.uid, 'tareas'), data);
      setTaskForm({ titulo: '', hora: '', recurrence: 'once', weekday: 1, date: HOY, color: DEFAULT_TASK_COLOR, detalle: '', origen: '' });
      setModal(null);
    } catch (e: unknown) {
      setModalError((e as Error).message ?? 'Error al guardar');
    }
  }

  async function deleteTask(id: string) {
    if (!user?.uid) return;
    try {
      await deleteDoc(doc(db, 'usuarios', user.uid, 'tareas', id));
    } catch (e) { console.error(e);
      showToast('Error al eliminar la tarea');
    }
  }

  // Propuesta de un mensaje de WhatsApp en "Mis círculos": abre el formulario de
  // evento con fecha, hora y grupo ya cargados. Se guarda recién al confirmar.
  function agendarDesdeInbox(item: FSInboxItem, grupo: FSGrupo, propuesta: { fecha: string; hora?: string }) {
    const titulo = item.texto.split(/[.\n]/)[0].trim().slice(0, 80) || 'Evento de WhatsApp';
    setEventoForm({
      titulo,
      fecha: propuesta.fecha,
      hora: propuesta.hora ?? '',
      detalle: item.texto,
      origen: 'whatsapp',
      grupoId: grupo.id,
      inboxId: item.id,
    });
    setModal('evento');
  }

  async function addEvento() {
    if (!user?.uid || !eventoForm.titulo.trim()) return;
    const data: Omit<FSEvento, 'id'> = {
      titulo: eventoForm.titulo.trim(),
      fecha: eventoForm.fecha,
      ...(eventoForm.hora ? { hora: eventoForm.hora } : {}),
      ...(eventoForm.detalle.trim() ? { detalle: eventoForm.detalle.trim() } : {}),
      ...(eventoForm.origen.trim() ? { origen: eventoForm.origen.trim() } : {}),
      ...(eventoForm.grupoId ? { grupoId: eventoForm.grupoId } : {}),
    };
    try {
      const col = collection(db, 'usuarios', user.uid, 'eventos');
      if (eventoForm.inboxId) {
        // El evento y el mensaje procesado van juntos: no queda uno sin el otro.
        const batch = writeBatch(db);
        batch.set(doc(col), data);
        batch.update(doc(db, 'usuarios', user.uid, 'inbox', eventoForm.inboxId), {
          procesado: true, procesadoComo: 'grupo', procesadoEn: new Date().toISOString(),
        });
        await batch.commit();
      } else {
        await addDoc(col, data);
      }
      setEventoForm(eventoVacio);
      setModal(null);
    } catch (e: unknown) {
      setModalError((e as Error).message ?? 'Error al guardar');
    }
  }

  async function deleteEvento(id: string) {
    if (!user?.uid) return;
    try {
      await deleteDoc(doc(db, 'usuarios', user.uid, 'eventos', id));
    } catch (e) { console.error(e);
      showToast('Error al eliminar el evento');
    }
  }

  async function addRutina() {
    if (!user?.uid || !rutinaForm.nombre.trim()) return;
    try {
      await addDoc(collection(db, 'usuarios', user.uid, 'rutinas'), {
        nombre: rutinaForm.nombre.trim(), diasSemana: rutinaForm.diasSemana,
        ejercicios: [], orden: fsRutinas.length,
      });
      setRutinaForm({ nombre: '', diasSemana: [] });
      setModal(null);
    } catch (e: unknown) {
      setModalError((e as Error).message ?? 'Error al guardar');
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- sin UI desde el rediseño de Gym (#31); se reconecta en el roadmap (Gym: crear, editar y borrar)
  async function deleteRutina(id: string) {
    if (!user?.uid) return;
    await deleteDoc(doc(db, 'usuarios', user.uid, 'rutinas', id));
  }

  async function addEjercicio() {
    if (!user?.uid || !targetRutinaId || !ejercicioForm.nombre.trim()) return;
    const rutina = fsRutinas.find(r => r.id === targetRutinaId);
    if (!rutina) return;
    const newEj: FSEjercicio = {
      id: crypto.randomUUID(), lastCompletedDate: null,
      nombre: ejercicioForm.nombre.trim(),
      ...(ejercicioForm.series  ? { series: ejercicioForm.series }   : {}),
      ...(ejercicioForm.reps    ? { reps: ejercicioForm.reps }       : {}),
      ...(ejercicioForm.notas   ? { notas: ejercicioForm.notas }     : {}),
      ...(ejercicioForm.mediaUrl ? { mediaUrl: ejercicioForm.mediaUrl } : {}),
    };
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'rutinas', targetRutinaId), {
        ejercicios: [...rutina.ejercicios, newEj],
      });
      setEjercicioForm({ nombre: '', series: 3, reps: '8-12', notas: '', mediaUrl: '' });
      setModal(null);
    } catch (e: unknown) {
      setModalError((e as Error).message ?? 'Error al guardar');
    }
  }

  async function updateEjercicio() {
    if (!user?.uid || !targetRutinaId || !targetEjercicioId || !ejercicioForm.nombre.trim()) return;
    const rutina = fsRutinas.find(r => r.id === targetRutinaId);
    if (!rutina) return;
    const ejercicios = (rutina.ejercicios ?? []).map(e => {
      if (e.id !== targetEjercicioId) return e;
      return {
        ...e,
        nombre: ejercicioForm.nombre.trim(),
        series: ejercicioForm.series || e.series,
        reps: ejercicioForm.reps || e.reps,
        notas: ejercicioForm.notas,
        mediaUrl: ejercicioForm.mediaUrl,
      };
    });
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'rutinas', targetRutinaId), { ejercicios });
      setEjercicioForm({ nombre: '', series: 3, reps: '8-12', notas: '', mediaUrl: '' });
      setTargetEjercicioId(null);
      setModal(null);
    } catch (e: unknown) {
      setModalError((e as Error).message ?? 'Error al guardar');
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- sin UI desde el rediseño de Gym (#31); se reconecta en el roadmap (Gym: crear, editar y borrar)
  async function deleteEjercicio(rutinaId: string, ejId: string) {
    if (!user?.uid) return;
    const opKey = `del-ej-${rutinaId}-${ejId}`;
    if (pendingOps.current.has(opKey)) return;
    pendingOps.current.add(opKey);
    const rutina = fsRutinas.find(r => r.id === rutinaId);
    if (!rutina) { pendingOps.current.delete(opKey); return; }
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'rutinas', rutinaId), {
        ejercicios: (rutina.ejercicios ?? []).filter(e => e.id !== ejId),
      });
    } catch (e) { console.error(e);
      showToast('Error al eliminar el ejercicio');
    } finally {
      pendingOps.current.delete(opKey);
    }
  }

  async function toggleEjercicio(rutinaId: string, ejId: string) {
    if (!user?.uid) return;
    const opKey = `ej-${rutinaId}-${ejId}`;
    if (pendingOps.current.has(opKey)) return;
    pendingOps.current.add(opKey);
    try {
      const rutinaRef = doc(db, 'usuarios', user.uid, 'rutinas', rutinaId);
      const statsRef  = doc(db, 'usuarios', user.uid, 'stats', 'main');
      await runTransaction(db, async tx => {
        const snap = await tx.get(rutinaRef);
        if (!snap.exists()) return;
        const data = snap.data() as FSRutina;
        const ej = (data.ejercicios ?? []).find(e => e.id === ejId);
        if (!ej) return;
        const completing = ej.lastCompletedDate !== getToday();
        const ejercicios = (data.ejercicios ?? []).map(e =>
          e.id !== ejId ? e : { ...e, lastCompletedDate: completing ? getToday() : null }
        );
        tx.update(rutinaRef, { ejercicios });
        tx.set(statsRef, { fuerza: { xp: increment(completing ? 5 : -5) } }, { merge: true });
      });
    } catch (e) { console.error(e);
      showToast('Error al guardar el ejercicio');
    } finally {
      pendingOps.current.delete(opKey);
    }
  }

  async function updateEjercicioSets(rutinaId: string, ejId: string, setsLog: SetLog[]) {
    if (!user?.uid) return;
    const opKey = `sets-${rutinaId}-${ejId}`;
    if (pendingOps.current.has(opKey)) return;
    pendingOps.current.add(opKey);
    try {
      const rutinaRef = doc(db, 'usuarios', user.uid, 'rutinas', rutinaId);
      await runTransaction(db, async tx => {
        const snap = await tx.get(rutinaRef);
        if (!snap.exists()) return;
        const data = snap.data() as FSRutina;
        const ejercicios = (data.ejercicios ?? []).map(e =>
          e.id === ejId ? { ...e, setsLog } : e
        );
        tx.update(rutinaRef, { ejercicios });
      });
    } catch (e) { console.error(e); }
    finally { pendingOps.current.delete(opKey); }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- sin UI desde el rediseño de Gym (#31); se reconecta en el roadmap (Gym: crear, editar y borrar)
  async function seedRutinaHipertrofia() {
    if (!user?.uid) return;
    const SEED = [
      { nombre: 'Pecho + Tríceps', diasSemana: [1], orden: 0, ejercicios: [
        { id: '1-1', nombre: 'Flexiones clásicas',       series: 4, reps: '12-15', notas: 'Manos al ancho de hombros',             lastCompletedDate: null },
        { id: '1-2', nombre: 'Flexiones diamante',       series: 3, reps: '10-12', notas: 'Manos juntas formando un diamante',      lastCompletedDate: null },
        { id: '1-3', nombre: 'Flexiones declinadas',     series: 3, reps: '10-12', notas: 'Pies elevados en silla o cama',          lastCompletedDate: null },
        { id: '1-4', nombre: 'Flexiones abiertas',       series: 3, reps: '12-15', notas: 'Manos más anchas que hombros',           lastCompletedDate: null },
        { id: '1-5', nombre: 'Dips en silla',            series: 4, reps: '10-12', notas: 'Manos apoyadas en silla, pies adelante', lastCompletedDate: null },
        { id: '1-6', nombre: 'Extensión tríceps c/peso', series: 3, reps: '12',    notas: 'Con mochila, bidón o lo que tengas',     lastCompletedDate: null },
      ]},
      { nombre: 'Espalda + Bíceps', diasSemana: [2], orden: 1, ejercicios: [
        { id: '2-1', nombre: 'Remo con bidones/mochila', series: 4, reps: '12',    notas: 'Inclinado 45°, tirar hacia el abdomen',          lastCompletedDate: null },
        { id: '2-2', nombre: 'Superman hold',            series: 4, reps: '15',    notas: 'Boca abajo, elevar brazos y piernas',            lastCompletedDate: null },
        { id: '2-3', nombre: 'Remo invertido (mesa)',    series: 3, reps: '10-12', notas: 'Acostado bajo una mesa resistente, tirar',       lastCompletedDate: null },
        { id: '2-4', nombre: 'Curl bíceps con peso',     series: 4, reps: '12',    notas: 'Con bidón de agua, mochila o bolsa',             lastCompletedDate: null },
        { id: '2-5', nombre: 'Curl martillo',            series: 3, reps: '12',    notas: 'Agarre neutro con el peso',                     lastCompletedDate: null },
        { id: '2-6', nombre: 'Encogimientos de hombros', series: 3, reps: '15',   notas: 'Con peso en cada mano',                         lastCompletedDate: null },
      ]},
      { nombre: 'Piernas + Core', diasSemana: [3], orden: 2, ejercicios: [
        { id: '3-1', nombre: 'Sentadillas',          series: 4, reps: '15-20',     notas: 'Con mochila cargada para más peso',               lastCompletedDate: null },
        { id: '3-2', nombre: 'Zancadas caminando',   series: 3, reps: '12 c/p',   notas: 'Paso largo, rodilla no pasa la punta del pie',    lastCompletedDate: null },
        { id: '3-3', nombre: 'Sentadilla búlgara',   series: 3, reps: '10 c/p',   notas: 'Pie trasero elevado en silla',                   lastCompletedDate: null },
        { id: '3-4', nombre: 'Puente de glúteos',    series: 4, reps: '15',       notas: 'Elevar cadera, apretar arriba 2s',               lastCompletedDate: null },
        { id: '3-5', nombre: 'Elevación de talones', series: 4, reps: '20',       notas: 'En un escalón, rango completo',                  lastCompletedDate: null },
        { id: '3-6', nombre: 'Plancha frontal',      series: 3, reps: '45s',      notas: 'Cuerpo recto, no hundir cadera',                 lastCompletedDate: null },
        { id: '3-7', nombre: 'Plancha lateral',      series: 3, reps: '30s c/l',  notas: 'Codo bajo el hombro',                           lastCompletedDate: null },
      ]},
      { nombre: 'Hombros + Core', diasSemana: [4], orden: 3, ejercicios: [
        { id: '4-1', nombre: 'Pike push-ups',           series: 4, reps: '10-12', notas: 'Cadera elevada en V invertida',             lastCompletedDate: null },
        { id: '4-2', nombre: 'Elevaciones laterales',   series: 4, reps: '15',    notas: 'Con bidones o botellas de agua',            lastCompletedDate: null },
        { id: '4-3', nombre: 'Elevaciones frontales',   series: 3, reps: '12',    notas: 'Alternar brazos',                          lastCompletedDate: null },
        { id: '4-4', nombre: 'Press militar con peso',  series: 3, reps: '12',    notas: 'Mochila, bidón o bolsa con peso',           lastCompletedDate: null },
        { id: '4-5', nombre: 'Face pull con toalla',    series: 3, reps: '15',    notas: 'Toalla enganchada en puerta',              lastCompletedDate: null },
        { id: '4-6', nombre: 'Crunch abdominal',        series: 4, reps: '20',    notas: 'Subir solo hasta omóplatos',               lastCompletedDate: null },
        { id: '4-7', nombre: 'Bicicleta abdominal',     series: 3, reps: '15 c/l', notas: 'Codo toca rodilla opuesta',              lastCompletedDate: null },
      ]},
      { nombre: 'Full Body + Intensidad', diasSemana: [5], orden: 4, ejercicios: [
        { id: '5-1', nombre: 'Burpees',                      series: 3, reps: '10',     notas: 'Explosivo, ritmo controlado',                   lastCompletedDate: null },
        { id: '5-2', nombre: 'Flexiones clásicas',           series: 3, reps: '15',     notas: 'Última serie al fallo',                         lastCompletedDate: null },
        { id: '5-3', nombre: 'Sentadillas con salto',        series: 3, reps: '12',     notas: 'Aterrizar suave con rodillas flexionadas',       lastCompletedDate: null },
        { id: '5-4', nombre: 'Remo con peso',                series: 3, reps: '12',     notas: 'Con mochila o bidones',                         lastCompletedDate: null },
        { id: '5-5', nombre: 'Zancadas con peso',            series: 3, reps: '10 c/p', notas: 'Mochila cargada',                               lastCompletedDate: null },
        { id: '5-6', nombre: 'Mountain climbers',            series: 3, reps: '30s',    notas: 'Ritmo rápido, core activado',                   lastCompletedDate: null },
        { id: '5-7', nombre: 'Plancha c/toque de hombros',   series: 3, reps: '12 c/l', notas: 'No rotar cadera',                              lastCompletedDate: null },
      ]},
    ];
    for (const r of SEED) {
      await addDoc(collection(db, 'usuarios', user.uid, 'rutinas'), r);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- sin UI desde el rediseño de Gym (#31); se reconecta en el roadmap (Gym: crear, editar y borrar)
  async function seedRutinas2daEtapa() {
    if (!user?.uid) return;
    if (!confirm('¿Reemplazar todas las rutinas actuales con la 2da Etapa (5 días de gym)?')) return;
    const SEED = [
      {
        nombre: 'PECHO', diasSemana: [1], orden: 0,
        ejercicios: [
          { id: crypto.randomUUID(), nombre: 'Press plano con barra',          series: 5, reps: '4-6 / 8-10', restTimerSecs: 180, notas: '',                                       lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Press inclinado con mancuernas', series: 4, reps: '8-10',       restTimerSecs: 150, notas: 'Mantener ángulo estable, retracción escapular', lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Press declinado con barra',      series: 3, reps: '8-10',       restTimerSecs: 90,  notas: 'Evitar rebote en el pecho',               lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Press declinado en máquina',     series: 3, reps: '12-15',      restTimerSecs: 90,  notas: 'Squeeze fuerte al centro 2s',              lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Cruces en polea baja',           series: 3, reps: '12-15',      restTimerSecs: 60,  notas: 'Trayectoria ligeramente ascendente',        lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Press en máquina convergente',   series: 3, reps: '15',         restTimerSecs: 60,  notas: 'Finalizar con bombeo, tensión continua',    lastCompletedDate: null },
        ],
      },
      {
        nombre: 'ESPALDA', diasSemana: [2], orden: 1,
        ejercicios: [
          { id: crypto.randomUUID(), nombre: 'Peso muerto convencional',          series: 4, reps: '3-5',   restTimerSecs: 180, notas: '',                                 lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Dominadas agarre neutro',           series: 4, reps: '6-10',  restTimerSecs: 150, notas: 'Pecho arriba, control en bajada', lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Remo mancuerna pesado',             series: 3, reps: '8-10',  restTimerSecs: 90,  notas: 'Codo atrás sin rotar tronco',     lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Jalón agarre abierto',             series: 3, reps: '10-12', restTimerSecs: 90,  notas: 'Llevar al pecho',                  lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Remo polea baja agarre cerrado',   series: 3, reps: '10-12', restTimerSecs: 90,  notas: 'Retraer escápulas al final',       lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Pullover mancuerna / polea',       series: 3, reps: '12-15', restTimerSecs: 60,  notas: 'Codos fijos, foco dorsal',         lastCompletedDate: null },
        ],
      },
      {
        nombre: 'PIERNA', diasSemana: [3], orden: 2,
        ejercicios: [
          { id: crypto.randomUUID(), nombre: 'Sentadilla frontal',                  series: 4, reps: '4-6',   restTimerSecs: 180, notas: '',                                          lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Prensa horizontal',                   series: 4, reps: '10-12', restTimerSecs: 150, notas: 'Pies medios, empuje parejo',                 lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Peso muerto rumano con mancuernas',   series: 4, reps: '8-10',  restTimerSecs: 90,  notas: 'Estiramiento femoral controlado',            lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Extensión de cuádriceps',             series: 3, reps: '12-15', restTimerSecs: 90,  notas: 'Pausa 1s arriba',                           lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Curl femoral sentado',                series: 3, reps: '10-12', restTimerSecs: 90,  notas: 'Controlar excéntrica 2-3s',                  lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Elevación de gemelos en prensa',      series: 3, reps: '12-15', restTimerSecs: 60,  notas: 'Recorrido completo, pausa arriba',           lastCompletedDate: null },
        ],
      },
      {
        nombre: 'HOMBROS', diasSemana: [4], orden: 3,
        ejercicios: [
          { id: crypto.randomUUID(), nombre: 'Press militar con mancuernas',            series: 4, reps: '5-7 / 8-10', restTimerSecs: 180, notas: '',                                    lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Elevaciones laterales pesadas',           series: 4, reps: '10-12',      restTimerSecs: 90,  notas: 'Ligeramente inclinadas',              lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Remo al mentón con barra Z',              series: 4, reps: '8-10',       restTimerSecs: 90,  notas: 'No elevar por encima del pecho',      lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Elevaciones laterales en polea baja',    series: 3, reps: '12-15',      restTimerSecs: 60,  notas: 'Tensión constante',                   lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Pájaros mancuernas / máquina',           series: 3, reps: '12-15',      restTimerSecs: 60,  notas: 'Aislar deltoide posterior',           lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Encogimientos con barra',                series: 3, reps: '10-12',      restTimerSecs: 60,  notas: 'Hombros arriba sin rotación',         lastCompletedDate: null },
        ],
      },
      {
        nombre: 'BRAZOS', diasSemana: [5], orden: 4,
        ejercicios: [
          { id: crypto.randomUUID(), nombre: 'Curl barra recta',           series: 4, reps: '8-10',  restTimerSecs: 90, notas: 'Codos fijos',         lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Curl mancuernas alternado',  series: 4, reps: '8-10',  restTimerSecs: 90, notas: 'Sin balanceo',         lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Curl Scott barra Z',         series: 3, reps: '10-12', restTimerSecs: 90, notas: 'Control total',        lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Curl polea alta cuerda',     series: 3, reps: '12-15', restTimerSecs: 75, notas: 'Tensión constante',    lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Curl invertido',             series: 3, reps: '12-15', restTimerSecs: 75, notas: 'Agarre prono o neutro', lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Fondos en banca o paralelas',series: 4, reps: '6-10',  restTimerSecs: 90, notas: 'Apertura mínima, control', lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Press francés con mancuernas',series: 4, reps: '8-10', restTimerSecs: 90, notas: 'Codos cerrados',       lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Extensión polea barra recta', series: 3, reps: '10-12',restTimerSecs: 90, notas: 'Sin mover hombros',    lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Jalón cuerda',               series: 3, reps: '12-15', restTimerSecs: 75, notas: 'Abrir al final del recorrido', lastCompletedDate: null },
        ],
      },
    ];
    const batch = writeBatch(db);
    for (const r of fsRutinas) {
      batch.delete(doc(db, 'usuarios', user.uid, 'rutinas', r.id));
    }
    await batch.commit();
    for (const r of SEED) {
      await addDoc(collection(db, 'usuarios', user.uid, 'rutinas'), r);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- sin UI desde el rediseño de Gym (#31); se reconecta en el roadmap (Gym: crear, editar y borrar)
  async function addRutinasFinde() {
    if (!user?.uid) return;
    const FINDE = [
      {
        nombre: 'PIERNAS — Finde', diasSemana: [6], orden: 5,
        ejercicios: [
          { id: crypto.randomUUID(), nombre: 'Hip thrust con barra',          series: 4, reps: '10-12', restTimerSecs: 90,  notas: 'Apretar glúteos arriba 2s',       lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Prensa pie alto (foco glúteo)', series: 3, reps: '10-12', restTimerSecs: 90,  notas: 'Pies altos y separados',          lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Sentadilla goblet con mancuerna',series: 3, reps: '12-15',restTimerSecs: 90,  notas: 'Bajá hasta el fondo, talones al piso', lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Curl femoral acostado',         series: 3, reps: '12-15', restTimerSecs: 75,  notas: 'Controlar excéntrica 2s',          lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Extensión de cuádriceps',        series: 3, reps: '15',    restTimerSecs: 60,  notas: 'Pausa 1s arriba, tensión constante', lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Elevación de gemelos de pie',   series: 4, reps: '15-20', restTimerSecs: 60,  notas: 'Rango completo, pausa arriba',    lastCompletedDate: null },
        ],
      },
      {
        nombre: 'PECHO — Finde', diasSemana: [0], orden: 6,
        ejercicios: [
          { id: crypto.randomUUID(), nombre: 'Press inclinado en máquina',    series: 4, reps: '12-15', restTimerSecs: 90,  notas: 'Foco en porción clavicular',      lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Aperturas con mancuernas plano',series: 3, reps: '12-15', restTimerSecs: 75,  notas: 'Leve flexión de codos, estirar bien', lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Fondos en paralelas',           series: 3, reps: '8-12',  restTimerSecs: 90,  notas: 'Ligero lean forward, codos controlados', lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Cruces en polea alta',          series: 3, reps: '15',    restTimerSecs: 60,  notas: 'Squeeze al cruzar',               lastCompletedDate: null },
          { id: crypto.randomUUID(), nombre: 'Press en máquina convergente',  series: 3, reps: '15-20', restTimerSecs: 60,  notas: 'Bombeo final, tensión continua',   lastCompletedDate: null },
        ],
      },
    ];
    for (const r of FINDE) {
      await addDoc(collection(db, 'usuarios', user.uid, 'rutinas'), r);
    }
  }

  // ── Biblioteca CRUD ───────────────────────────────────────────────────────────

  async function addLibro() {
    if (!user?.uid || !libroForm.titulo.trim()) return;
    const capitulos: FSCapitulo[] = Array.from({ length: libroForm.totalCapitulos }, (_, i) => ({
      id: crypto.randomUUID(), numero: i + 1, leido: false,
    }));
    try {
      await addDoc(collection(db, 'usuarios', user.uid, 'libros'), {
        titulo: libroForm.titulo.trim(), autor: libroForm.autor.trim() || null,
        estado: libroForm.estado, capitulos, xpPorCapitulo: libroForm.xpPorCapitulo,
      });
      setLibroForm({ titulo: '', autor: '', estado: 'pendiente', totalCapitulos: 10, xpPorCapitulo: 5 });
      setModal(null);
    } catch (e: unknown) {
      setModalError((e as Error).message ?? 'Error al guardar');
    }
  }

  async function deleteLibro(id: string) {
    if (!user?.uid) return;
    try {
      await deleteDoc(doc(db, 'usuarios', user.uid, 'libros', id));
      if (expandedLibro === id) setExpandedLibro(null);
    } catch (e) { console.error(e);
      showToast('Error al eliminar el libro');
    }
  }

  async function updateLibroEstado(libroId: string, estado: EstadoLibro) {
    if (!user?.uid) return;
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'libros', libroId), { estado });
    } catch (e) { console.error(e);
      showToast('Error al actualizar el estado');
    }
  }

  async function toggleCapitulo(libroId: string, capId: string) {
    if (!user?.uid) return;
    const opKey = `cap-${libroId}-${capId}`;
    if (pendingOps.current.has(opKey)) return;
    pendingOps.current.add(opKey);
    try {
      const libroRef = doc(db, 'usuarios', user.uid, 'libros', libroId);
      const statsRef  = doc(db, 'usuarios', user.uid, 'stats', 'main');
      await runTransaction(db, async tx => {
        const snap = await tx.get(libroRef);
        if (!snap.exists()) return;
        const data = snap.data() as FSLibro;
        const cap = (data.capitulos ?? []).find(c => c.id === capId);
        if (!cap) return;
        const completing = !cap.leido;
        const capitulos = (data.capitulos ?? []).map(c => c.id !== capId ? c : { ...c, leido: completing });
        tx.update(libroRef, { capitulos });
        tx.set(statsRef, { inteligencia: { xp: increment(completing ? data.xpPorCapitulo : -data.xpPorCapitulo) } }, { merge: true });
      });
    } catch (e) { console.error(e);
      showToast('Error al guardar el capítulo');
    } finally {
      pendingOps.current.delete(opKey);
    }
  }

  async function saveCapituloNotas(libroId: string, capId: string, notas: string) {
    if (!user?.uid) return;
    const libro = fsLibros.find(l => l.id === libroId);
    if (!libro) return;
    const capitulos = (libro.capitulos ?? []).map(c => c.id !== capId ? c : { ...c, notas });
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'libros', libroId), { capitulos });
    } catch (e) { console.error(e);
      showToast('Error al guardar las notas');
    }
  }

  // ── Facultad CRUD ─────────────────────────────────────────────────────────────

  async function addMateria() {
    if (!user?.uid || !materiaForm.nombre.trim()) return;
    try {
      await addDoc(collection(db, 'usuarios', user.uid, 'materias'), {
        nombre: materiaForm.nombre.trim(), color: materiaForm.color,
        materiales: [], tareas: [], examenes: [],
      });
      setMateriaForm({ nombre: '', color: '#6366f1' });
      setModal(null);
    } catch (e: unknown) {
      setModalError((e as Error).message ?? 'Error al guardar');
    }
  }

  async function deleteMateria(id: string) {
    if (!user?.uid) return;
    try {
      await deleteDoc(doc(db, 'usuarios', user.uid, 'materias', id));
      if (selectedMateria === id) setSelectedMateria(null);
    } catch (e) { console.error(e);
      showToast('Error al eliminar la materia');
    }
  }

  async function addMaterial() {
    if (!user?.uid || !targetMateriaId || !materialForm.titulo.trim()) return;
    const materia = fsMaterias.find(m => m.id === targetMateriaId);
    if (!materia) return;
    const newMat: FSMaterial = {
      id: crypto.randomUUID(), tipo: materialForm.tipo, titulo: materialForm.titulo.trim(),
      ...(materialForm.contenido.trim() ? { contenido: materialForm.contenido.trim() } : {}),
      ...(materialForm.url.trim() ? { url: materialForm.url.trim() } : {}),
    };
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'materias', targetMateriaId), { materiales: [...materia.materiales, newMat] });
      setMaterialForm({ tipo: 'nota', titulo: '', contenido: '', url: '' });
      setModal(null);
    } catch (e: unknown) {
      setModalError((e as Error).message ?? 'Error al guardar');
    }
  }

  async function deleteMaterial(materiaId: string, matId: string) {
    if (!user?.uid) return;
    const opKey = `del-mat-${materiaId}-${matId}`;
    if (pendingOps.current.has(opKey)) return;
    pendingOps.current.add(opKey);
    const m = fsMaterias.find(x => x.id === materiaId);
    if (!m) { pendingOps.current.delete(opKey); return; }
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'materias', materiaId), { materiales: (m.materiales ?? []).filter(x => x.id !== matId) });
    } catch (e) { console.error(e);
      showToast('Error al eliminar el material');
    } finally {
      pendingOps.current.delete(opKey);
    }
  }

  async function addTareaFac() {
    if (!user?.uid || !targetMateriaId || !tareaFacForm.titulo.trim()) return;
    const materia = fsMaterias.find(m => m.id === targetMateriaId);
    if (!materia) return;
    const newT: FSTareaFac = {
      id: crypto.randomUUID(), titulo: tareaFacForm.titulo.trim(), completada: false,
      ...(tareaFacForm.fecha ? { fecha: tareaFacForm.fecha } : {}),
    };
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'materias', targetMateriaId), { tareas: [...(materia.tareas ?? []), newT] });
      setTareaFacForm({ titulo: '', fecha: '' });
      setModal(null);
    } catch (e: unknown) {
      setModalError((e as Error).message ?? 'Error al guardar');
    }
  }

  async function toggleTareaFac(materiaId: string, tareaId: string) {
    if (!user?.uid) return;
    const m = fsMaterias.find(x => x.id === materiaId);
    if (!m) return;
    const t = (m.tareas ?? []).find(x => x.id === tareaId);
    if (!t) return;
    const completing = !t.completada;
    const tareas = (m.tareas ?? []).map(x => x.id !== tareaId ? x : { ...x, completada: completing });
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'usuarios', user.uid, 'materias', materiaId), { tareas });
      batch.set(doc(db, 'usuarios', user.uid, 'stats', 'main'),
        { inteligencia: { xp: increment(completing ? 15 : -15) } }, { merge: true });
      await batch.commit();
    } catch (e) { console.error(e);
      showToast('Error al guardar la tarea');
    }
  }

  async function deleteTareaFac(materiaId: string, tareaId: string) {
    if (!user?.uid) return;
    const m = fsMaterias.find(x => x.id === materiaId);
    if (!m) return;
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'materias', materiaId), { tareas: (m.tareas ?? []).filter(x => x.id !== tareaId) });
    } catch (e) { console.error(e);
      showToast('Error al eliminar la tarea');
    }
  }

  async function addExamen() {
    if (!user?.uid || !targetMateriaId || !examenForm.titulo.trim()) return;
    const materia = fsMaterias.find(m => m.id === targetMateriaId);
    if (!materia) return;
    const nota    = examenForm.nota    ? parseFloat(examenForm.nota)    : undefined;
    const notaMax = examenForm.notaMax ? parseFloat(examenForm.notaMax) : 10;
    const newEx: FSExamen = {
      id: Date.now().toString(), titulo: examenForm.titulo.trim(), notaMax,
      ...(examenForm.fecha ? { fecha: examenForm.fecha } : {}),
      ...(nota !== undefined ? { nota } : {}),
    };
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'usuarios', user.uid, 'materias', targetMateriaId), { examenes: [...(materia.examenes ?? []), newEx] });
      if (nota !== undefined) {
        const xp = Math.round((nota / notaMax) * 30);
        batch.set(doc(db, 'usuarios', user.uid, 'stats', 'main'),
          { inteligencia: { xp: increment(xp) } }, { merge: true });
      }
      await batch.commit();
      setExamenForm({ titulo: '', fecha: '', nota: '', notaMax: '10' });
      setModal(null);
    } catch (e: unknown) {
      setModalError((e as Error).message ?? 'Error al guardar');
    }
  }

  async function deleteExamen(materiaId: string, examenId: string) {
    if (!user?.uid) return;
    const m = fsMaterias.find(x => x.id === materiaId);
    if (!m) return;
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'materias', materiaId), { examenes: (m.examenes ?? []).filter(x => x.id !== examenId) });
    } catch (e) { console.error(e);
      showToast('Error al eliminar el examen');
    }
  }

  // Diario: valoraciones, guardados y preferencias viven en diario_prefs/main.
  // Siempre setDoc con merge: el documento puede no existir y no hay que pisar
  // los campos que no se tocan.
  const diarioPrefsRef = () => doc(db, 'usuarios', user!.uid, 'diario_prefs', 'main');

  async function reactArticulo(artId: string, reaction: DiarioReaction, tags: string[]) {
    if (!user?.uid) return;
    const prev = fsDiarioPrefs;
    const prevReaction = prev.reactions[artId];
    const quitar = prevReaction === reaction; // tocar de nuevo deshace la valoración
    const valor = (r?: DiarioReaction) => (r === 'like' ? 3 : r === 'dislike' ? -3 : 0);
    const delta = (quitar ? 0 : valor(reaction)) - valor(prevReaction);
    const newReactions = { ...prev.reactions };
    if (quitar) delete newReactions[artId]; else newReactions[artId] = reaction;
    const newTagScores = { ...prev.tagScores };
    for (const tag of tags) newTagScores[tag] = (newTagScores[tag] ?? 0) + delta;
    setFsDiarioPrefs(p => ({ ...p, reactions: newReactions, tagScores: newTagScores }));
    try {
      // Incrementos, no valores absolutos: otro dispositivo pudo haber sumado puntos.
      await setDoc(diarioPrefsRef(), {
        reactions: { [artId]: quitar ? deleteField() : reaction },
        ...(delta !== 0 && tags.length ? { tagScores: Object.fromEntries(tags.map(t => [t, increment(delta)])) } : {}),
      }, { merge: true });
    } catch (e) {
      console.error(e);
      setFsDiarioPrefs(p => ({ ...p, reactions: prev.reactions, tagScores: prev.tagScores }));
      showToast('No se pudo guardar la valoración');
    }
  }

  async function toggleGuardado(art: ArticuloEdicion | ArticuloGuardado) {
    if (!user?.uid) return;
    const prev = fsDiarioPrefs.guardados ?? {};
    const yaEsta = Boolean(prev[art.id]);
    if (!yaEsta && Object.keys(prev).length >= MAX_GUARDADOS) {
      showToast(`Llegaste al máximo de ${MAX_GUARDADOS} notas guardadas`);
      return;
    }
    const nuevo = yaEsta ? undefined : 'seccion' in art ? aGuardado(art) : { ...art, guardadoEn: new Date().toISOString() };
    setFsDiarioPrefs(p => {
      const guardados = { ...(p.guardados ?? {}) };
      if (nuevo) guardados[art.id] = nuevo; else delete guardados[art.id];
      return { ...p, guardados };
    });
    try {
      await setDoc(diarioPrefsRef(), { guardados: { [art.id]: nuevo ?? deleteField() } }, { merge: true });
      if (nuevo) showToast('Guardado en tu diario', true);
    } catch (e) {
      console.error(e);
      setFsDiarioPrefs(p => ({ ...p, guardados: prev }));
      showToast('No se pudo guardar la nota');
    }
  }

  async function guardarPrefsDeportes(deportes: DeporteId[], equipos: string[]) {
    if (!user?.uid) return;
    const prev = { deportes: fsDiarioPrefs.deportes, equipos: fsDiarioPrefs.equipos };
    setFsDiarioPrefs(p => ({ ...p, deportes, equipos }));
    try {
      await setDoc(diarioPrefsRef(), { deportes, equipos }, { merge: true });
    } catch (e) {
      console.error(e);
      setFsDiarioPrefs(p => ({ ...p, ...prev }));
      showToast('No se pudieron guardar tus deportes');
    }
  }

  async function terminarEdicion(fecha: string) {
    if (!user?.uid) return;
    setFsDiarioPrefs(p => ({ ...p, edicionTerminada: fecha }));
    try {
      await setDoc(diarioPrefsRef(), { edicionTerminada: fecha }, { merge: true });
      showToast('Edición terminada. Hasta mañana.', true);
    } catch (e) {
      console.error(e);
      showToast('No se pudo marcar la edición');
    }
  }

  async function saveEntradaDiario(data: Omit<FSEntradaDiario, 'id'>, id?: string) {
    if (!user?.uid) return;
    try {
      const col = collection(db, 'usuarios', user.uid, 'diario');
      if (id) {
        await updateDoc(doc(col, id), { ...data, titulo: data.titulo || deleteField(), area: data.area ?? deleteField(), updatedAt: HOY });
        showToast('Nota actualizada', true);
      } else {
        await addDoc(col, { ...data, fecha: HOY, updatedAt: HOY });
        showToast('Nota guardada', true);
      }
    } catch (e) { console.error(e); showToast('Error al guardar la nota'); }
  }

  async function guardarReflexionCierreDia(reflexion: string) {
    if (!user?.uid || !reflexion.trim()) return;
    try {
      const col = collection(db, 'usuarios', user.uid, 'diario');
      await addDoc(col, {
        tipo: 'reflexion',
        titulo: `Cierre del día - ${HOY}`,
        contenido: reflexion,
        area: 'general',
        fecha: HOY,
        updatedAt: HOY,
        tags: ['cierre_dia'],
      });
      showToast('Reflexión guardada', true);
    } catch (e) {
      console.error(e);
      showToast('Error al guardar la reflexión');
    }
  }

  async function guardarBitacora(texto: string) {
    if (!user?.uid || !texto.trim()) return;
    try {
      const col = collection(db, 'usuarios', user.uid, 'diario');
      await addDoc(col, {
        tipo: 'bitacora',
        contenido: texto,
        area: 'general',
        fecha: HOY,
        updatedAt: HOY,
        tags: ['bitacora'],
      });
      showToast('Anotación guardada', true);
    } catch (e) {
      console.error(e);
      showToast('Error al guardar la anotación');
    }
  }

  async function agregarRoca(titulo: string) {
    if (!user?.uid || !titulo.trim()) return;
    try {
      const col = collection(db, 'usuarios', user.uid, 'rocas');
      const semana = HOY.slice(0, 7); // YYYY-WW
      await addDoc(col, {
        titulo,
        descripcion: '',
        progreso: 0,
        meta: 100,
        semana,
      });
      showToast('Roca agregada', true);
    } catch (e) {
      console.error(e);
      showToast('Error al agregar roca');
    }
  }

  async function actualizarRocaProgreso(id: string, progreso: number) {
    if (!user?.uid) return;
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'rocas', id), { progreso });
      showToast('Progreso actualizado', true);
    } catch (e) {
      console.error(e);
      showToast('Error al actualizar');
    }
  }

  async function eliminarRoca(id: string) {
    if (!user?.uid) return;
    try {
      await deleteDoc(doc(db, 'usuarios', user.uid, 'rocas', id));
      showToast('Roca eliminada');
    } catch (e) {
      console.error(e);
      showToast('Error al eliminar roca');
    }
  }

  async function deleteEntradaDiario(id: string) {
    if (!user?.uid) return;
    try {
      await deleteDoc(doc(db, 'usuarios', user.uid, 'diario', id));
      showToast('Nota eliminada');
    } catch (e) { console.error(e); showToast('Error al eliminar la nota'); }
  }

  // ── Segundo Cerebro: personas y grupos ────────────────────────────────────

  // updateDoc no toca las keys ausentes, asi que un campo omitido nunca se
  // vacia. Los formularios mandan '' para "borrame esto"; aca lo traducimos a
  // deleteField(). Los arrays vienen siempre presentes, con [] cuando estan
  // vacios, asi que no necesitan este tratamiento.
  function conBorrados<T extends object>(data: T) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) out[k] = v === '' ? deleteField() : v;
    return out;
  }
  // Ojo: usamos updateDoc, no setDoc. Los formularios no cargan xpOtorgado /
  // ultimoContacto / createdAt, y con updateDoc las keys ausentes no se tocan.
  // Si esto migra a setDoc, esos campos se borran.

  async function savePersona(data: Omit<FSPersona, 'id'>, id?: string) {
    if (!user?.uid) return;
    try {
      const col = collection(db, 'usuarios', user.uid, 'personas');
      if (id) {
        await updateDoc(doc(col, id), { ...conBorrados(data), updatedAt: HOY });
        showToast('Persona actualizada', true);
      } else {
        await addDoc(col, { ...data, createdAt: HOY, updatedAt: HOY });
        showToast('Persona guardada', true);
      }
    } catch (e) { console.error(e); showToast('Error al guardar la persona'); }
  }

  async function deletePersona(id: string) {
    if (!user?.uid) return;
    try {
      await deleteDoc(doc(db, 'usuarios', user.uid, 'personas', id));
      showToast('Persona eliminada');
    } catch (e) { console.error(e); showToast('Error al eliminar la persona'); }
  }

  // Edición rápida desde la ficha (tildar un pendiente, corregir una fecha):
  // escribe solo esos arrays, completos, sin pasar por el formulario entero.
  async function patchCerebro(
    col: 'personas' | 'grupos', id: string,
    campos: Pick<FSPersona, 'pendientes' | 'fechasClave'>,
  ) {
    if (!user?.uid) return;
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, col, id), { ...campos, updatedAt: HOY });
    } catch (e) { console.error(e); showToast('Error al guardar el cambio'); }
  }

  // Renombra un tag (o lo borra, con `nuevo` = null) en todas las notas,
  // personas y grupos que lo tienen. Renombrar a un tag que ya existe los
  // fusiona sin dejar duplicados. Solo escribe los documentos afectados.
  // null quita la foto propia y vuelve a la de Google.
  async function guardarFotoPerfil(foto: string | null) {
    if (!user?.uid) return;
    await setDoc(doc(db, 'usuarios', user.uid, 'perfil', 'main'),
      foto ? { foto, actualizada: new Date().toISOString() } : { foto: deleteField() },
      { merge: true });
  }

  async function guardarRelaciones(lista: FSRelacion[]) {
    if (!user?.uid) return;
    await setDoc(doc(db, 'usuarios', user.uid, 'cerebro_prefs', 'main'), { relaciones: lista }, { merge: true });
  }

  async function renombrarTag(viejo: string, nuevo: string | null) {
    if (!user?.uid) return;
    const uid = user.uid;
    const destino = nuevo?.trim() || null;
    if (destino === viejo) return;
    const remap = (tags: string[]) => {
      const out = tags.flatMap(t => t === viejo ? (destino ? [destino] : []) : [t]);
      return [...new Set(out)];
    };
    const ops: { col: string; id: string; tags: string[] }[] = [
      ...fsDiario.filter(e => e.tags?.includes(viejo)).map(e => ({ col: 'diario', id: e.id, tags: remap(e.tags!) })),
      ...fsPersonas.filter(p => p.tags?.includes(viejo)).map(p => ({ col: 'personas', id: p.id, tags: remap(p.tags!) })),
      ...fsGrupos.filter(g => g.tags?.includes(viejo)).map(g => ({ col: 'grupos', id: g.id, tags: remap(g.tags!) })),
    ];
    if (ops.length === 0) return;
    try {
      // Un writeBatch admite hasta 500 operaciones: se parte de a 450.
      for (let i = 0; i < ops.length; i += 450) {
        const batch = writeBatch(db);
        for (const o of ops.slice(i, i + 450)) {
          batch.update(doc(db, 'usuarios', uid, o.col, o.id), { tags: o.tags });
        }
        await batch.commit();
      }
      showToast(destino ? `#${viejo} → #${destino} en ${ops.length} lugar${ops.length > 1 ? 'es' : ''}` : `#${viejo} borrado de ${ops.length} lugar${ops.length > 1 ? 'es' : ''}`, true);
    } catch (e) { console.error(e); showToast('Error al actualizar el tag'); }
  }

  // ── Inbox ─────────────────────────────────────────────────────────────────

  async function capturarInbox(texto: string) {
    if (!user?.uid || !texto.trim()) return;
    try {
      await addDoc(collection(db, 'usuarios', user.uid, 'inbox'), {
        texto: texto.trim(), origen: 'manual', recibidoEn: new Date().toISOString(), procesado: false,
      });
    } catch (e) {
      console.error(e);
      showToast('Error al guardar en el inbox');
      throw e;   // el campo que llamó recupera el texto
    }
  }

  async function borrarInbox(id: string) {
    if (!user?.uid) return;
    try { await deleteDoc(doc(db, 'usuarios', user.uid, 'inbox', id)); }
    catch (e) { console.error(e); showToast('Error al borrar del inbox'); }
  }

  // Convierte un ítem del inbox en otra cosa y lo marca como procesado, todo
  // en un mismo writeBatch: o se crea el destino y se procesa el ítem, o nada.
  async function procesarInbox(
    item: FSInboxItem, destino: InboxDestino,
    opts: { titulo: string; texto: string; fecha?: string; targetId?: string },
  ) {
    if (!user?.uid) return;
    const uid = user.uid;
    const titulo = opts.titulo.trim();
    // Lo que vino de afuera conserva de dónde salió.
    const pie = [
      item.remitente ? `— vía ${item.remitente}` : '',
      item.url ? `[fuente](${item.url})` : '',
    ].filter(Boolean).join(' · ');
    const contenido = [opts.texto.trim(), pie].filter(Boolean).join('\n\n');
    const batch = writeBatch(db);
    const nuevaNota = () => {
      const ref = doc(collection(db, 'usuarios', uid, 'diario'));
      batch.set(ref, {
        fecha: HOY, updatedAt: HOY, contenido: contenido || titulo,
        tags: [], links: [],
        ...(titulo ? { titulo } : {}),
        ...(destino === 'idea' ? { area: 'projects' } : {}),
      });
      return ref.id;
    };
    try {
      if (destino === 'nota' || destino === 'idea') {
        nuevaNota();
      } else if (destino === 'tarea') {
        batch.set(doc(collection(db, 'usuarios', uid, 'tareas')), {
          titulo: titulo || opts.texto.trim().slice(0, 80), recurrence: 'once',
          date: opts.fecha || HOY, color: DEFAULT_TASK_COLOR, completedDates: [],
        });
      } else if (destino === 'mision') {
        batch.set(doc(collection(db, 'usuarios', uid, 'misiones')), {
          titulo: titulo || opts.texto.trim().slice(0, 80), completada: false, parentId: null,
          orden: fsMisiones.filter(m => m.parentId === null).length,
          ...(opts.texto.trim() ? { descripcion: opts.texto.trim() } : {}),
        });
      } else {
        // Persona o grupo: se crea una nota y se la linkea, como cualquier nota relacionada.
        const col = destino === 'persona' ? 'personas' : 'grupos';
        const target = (destino === 'persona' ? fsPersonas : fsGrupos).find(x => x.id === opts.targetId);
        if (!target) { showToast(destino === 'persona' ? 'Elegí una persona' : 'Elegí un grupo'); return; }
        const notaId = nuevaNota();
        batch.update(doc(db, 'usuarios', uid, col, target.id), {
          links: [...(target.links ?? []), notaId], updatedAt: HOY,
        });
      }
      batch.update(doc(db, 'usuarios', uid, 'inbox', item.id), {
        procesado: true, procesadoComo: destino, procesadoEn: new Date().toISOString(),
      });
      await batch.commit();
      const etiqueta: Record<InboxDestino, string> = {
        nota: 'nota', idea: 'idea', tarea: 'tarea', mision: 'misión', persona: 'nota de la persona', grupo: 'nota del grupo',
      };
      showToast(`Guardado como ${etiqueta[destino]}`, true);
    } catch (e) { console.error(e); showToast('Error al procesar el ítem'); }
  }

  async function saveGrupo(data: Omit<FSGrupo, 'id'>, id?: string) {
    if (!user?.uid) return;
    try {
      const col = collection(db, 'usuarios', user.uid, 'grupos');
      if (id) {
        await updateDoc(doc(col, id), { ...conBorrados(data), updatedAt: HOY });
        showToast('Grupo actualizado', true);
      } else {
        await addDoc(col, { ...data, createdAt: HOY, updatedAt: HOY });
        showToast('Grupo guardado', true);
      }
    } catch (e) { console.error(e); showToast('Error al guardar el grupo'); }
  }

  // La membresia vive solo en persona.grupos, asi que borrar un grupo obliga a
  // limpiarle el id a cada persona que lo referencia, o quedan ids colgados.
  async function deleteGrupo(id: string) {
    if (!user?.uid) return;
    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'usuarios', uid, 'grupos', id));
      for (const p of fsPersonas.filter(p => p.grupos?.includes(id))) {
        batch.update(doc(db, 'usuarios', uid, 'personas', p.id), {
          grupos: (p.grupos ?? []).filter(g => g !== id),
        });
      }
      await batch.commit();
      showToast('Grupo eliminado');
    } catch (e) { console.error(e); showToast('Error al eliminar el grupo'); }
  }

  // Escribe solo el diff: las personas que entran y las que salen del grupo.
  async function setMiembrosGrupo(grupoId: string, personaIds: string[]) {
    if (!user?.uid) return;
    const uid = user.uid;
    try {
      const deseados = new Set(personaIds);
      const batch = writeBatch(db);
      let cambios = 0;
      for (const p of fsPersonas) {
        const estaba = p.grupos?.includes(grupoId) ?? false;
        const deberia = deseados.has(p.id);
        if (estaba === deberia) continue;
        const grupos = deberia
          ? [...(p.grupos ?? []), grupoId]
          : (p.grupos ?? []).filter(g => g !== grupoId);
        batch.update(doc(db, 'usuarios', uid, 'personas', p.id), { grupos });
        cambios++;
      }
      if (cambios === 0) return;
      await batch.commit();
      showToast('Miembros actualizados', true);
    } catch (e) { console.error(e); showToast('Error al actualizar los miembros'); }
  }

  async function connectGCal() {
    if (!user) return;
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/calendar.readonly');
    try {
      const result = await reauthenticateWithPopup(user, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setGcalToken(credential.accessToken);
        sessionStorage.setItem('gcal_token', credential.accessToken);
        sessionStorage.setItem('gcal_token_exp', (Date.now() + 3500 * 1000).toString());
      }
    } catch (err) {
      console.error('Error connecting Google Calendar:', err);
    }
  }

  // Exportar todos los datos como JSON (las 17 colecciones y los 3 docs únicos)
  function exportarDatos() {
    const backup = {
      schemaVersion: 1,
      exportadoEn: new Date().toISOString(),
      stats: fsStats, diario_prefs: fsDiarioPrefs, cerebro_prefs: { relaciones: fsRelaciones },
      habitos: fsHabitos, tareas: fsTareas, eventos: fsEventos, misiones: fsMisiones, rocas: fsRocas,
      rutinas: fsRutinas, libros: fsLibros, materias: fsMaterias,
      diario: fsDiario, personas: fsPersonas, grupos: fsGrupos, inbox: fsInbox, objetivos_cha: fsObjetivosCHA,
      transacciones: fsTransacciones, sueldos_meta: fsSueldosMeta, presupuestos: fsPresupuestos, metas_ahorro: fsMetas,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `miAppEstudio-backup-${getToday()}.json`; a.click();
  }

  // Cerrar sesión borra también lo que quedó en el dispositivo: la caché de Firestore
  // (copia de todos los datos), el historial del chat y las notas del día.
  async function cerrarSesion() {
    try {
      for (const k of Object.keys(localStorage)) {
        if (k === 'cerebro_chat_history' || k.startsWith('cierre_dia_') || k.startsWith('focus_')) localStorage.removeItem(k);
      }
      sessionStorage.removeItem('gcal_token');
      sessionStorage.removeItem('gcal_token_exp');
    } catch (e) { console.error('No se pudo limpiar el almacenamiento local', e); }
    await signOut(auth);
    try {
      await terminate(db);
      await clearIndexedDbPersistence(db);
    } catch (e) { console.error('No se pudo borrar la caché de Firestore', e); }
    window.location.reload();
  }

  // Desde los botones de la app se pide confirmación: cerrar sesión borra la caché del dispositivo
  // y hay que volver a entrar con Google.
  function pedirCerrarSesion() {
    if (confirm('¿Cerrar sesión? Vas a tener que volver a entrar con Google.')) void cerrarSesion();
  }

  // Discord webhook

  function disconnectGCal() {
    setGcalToken(null);
    setGcalEvents([]);
    sessionStorage.removeItem('gcal_token');
    sessionStorage.removeItem('gcal_token_exp');
  }

  function gcalForDate(d: Date): GCalEvent[] {
    const dStr = isoDe(d);
    return gcalEvents.filter(ev => {
      const start = ev.start.dateTime ? ev.start.dateTime.slice(0, 10) : ev.start.date;
      return start === dStr;
    });
  }

  function gcalTime(ev: GCalEvent): string {
    return ev.start.dateTime ? format(new Date(ev.start.dateTime), 'HH:mm') : 'Todo el día';
  }

  function openEditTx(t: FSTransaccion) {
    setEditingTxId(t.id);
    setTxForm({ descripcion: t.descripcion, monto: t.monto.toString(), tipo: t.tipo, categoria: t.categoria, fecha: t.fecha, moneda: t.moneda ?? 'ARS' });
    setShowTxModal(true);
  }

  function closeTxModal() {
    setShowTxModal(false);
    setEditingTxId(null);
    setTxForm({ descripcion: '', monto: '', tipo: 'gasto', categoria: '', fecha: HOY, moneda: 'ARS' });
  }

  async function saveTransaccion() {
    if (!user?.uid || !txForm.descripcion.trim() || !txForm.monto) return;
    const data = {
      descripcion: txForm.descripcion.trim(),
      monto: parseFloat(txForm.monto),
      tipo: txForm.tipo,
      categoria: txForm.categoria || (txForm.tipo === 'ingreso' ? '💼 Trabajo' : '📦 Otro'),
      fecha: txForm.fecha,
      moneda: txForm.moneda,
    };
    try {
      if (editingTxId) {
        await updateDoc(doc(db, 'usuarios', user.uid, 'transacciones', editingTxId), data);
        showToast('Transacción actualizada', true);
      } else {
        await addDoc(collection(db, 'usuarios', user.uid, 'transacciones'), data);
        showToast('Transacción guardada', true);
      }
      closeTxModal();
    } catch (e) { console.error(e);
      showToast('Error al guardar la transacción');
    }
  }

  async function deleteTransaccion(id: string) {
    if (!user?.uid) return;
    try {
      await deleteDoc(doc(db, 'usuarios', user.uid, 'transacciones', id));
    } catch (e) { console.error(e);
      showToast('Error al eliminar la transacción');
    }
  }

  async function saveSueldoMeta() {
    if (!user?.uid || !sueldoForm.montoEsperado) return;
    const docId = `${txMesFilter}_${sueldoForm.moneda}`;
    try {
      await setDoc(doc(db, 'usuarios', user.uid, 'sueldos_meta', docId), {
        mes: txMesFilter,
        montoEsperado: parseFloat(sueldoForm.montoEsperado),
        moneda: sueldoForm.moneda,
      });
      setShowSueldoModal(false);
      showToast('Sueldo configurado', true);
    } catch (e) { console.error(e); showToast('Error al guardar el sueldo'); }
  }

  async function savePresupuesto() {
    if (!user?.uid || !presupForm.categoria || !presupForm.monto) return;
    try {
      const data = { mes: txMesFilter, categoria: presupForm.categoria, monto: parseFloat(presupForm.monto), moneda: presupForm.moneda };
      if (editingPresupId) {
        await updateDoc(doc(db, 'usuarios', user.uid, 'presupuestos', editingPresupId), data);
        showToast('Presupuesto actualizado', true);
      } else {
        await addDoc(collection(db, 'usuarios', user.uid, 'presupuestos'), data);
        showToast('Presupuesto guardado', true);
      }
      setShowPresupModal(false); setEditingPresupId(null); setPresupForm({ categoria: '', monto: '', moneda: 'ARS' });
    } catch (e) { console.error(e); showToast('Error al guardar presupuesto'); }
  }

  async function deletePresupuesto(id: string) {
    if (!user?.uid) return;
    try { await deleteDoc(doc(db, 'usuarios', user.uid, 'presupuestos', id)); }
    catch (e) { console.error(e); showToast('Error al eliminar presupuesto'); }
  }

  // Solo se ofrece cuando el mes actual está vacío, así que no puede duplicar
  // categorías. El flag copiandoPresup evita que dos toques seguidos dupliquen.
  async function copiarPresupuestosDelMesAnterior() {
    if (!user?.uid || presupuestosMesPrevio.length === 0 || copiandoPresup) return;
    setCopiandoPresup(true);
    try {
      const col = collection(db, 'usuarios', user.uid, 'presupuestos');
      const batch = writeBatch(db);
      for (const p of presupuestosMesPrevio) {
        // doc(col) sin id devuelve una referencia nueva con id automático
        batch.set(doc(col), { mes: txMesFilter, categoria: p.categoria, monto: p.monto, moneda: p.moneda });
      }
      await batch.commit();
      showToast(`${presupuestosMesPrevio.length} presupuestos copiados`, true);
    } catch (e) {
      console.error(e); showToast('Error al copiar los presupuestos');
    } finally {
      setCopiandoPresup(false);
    }
  }

  async function saveMetaAhorro() {
    if (!user?.uid || !metaForm.nombre.trim() || !metaForm.montoObjetivo) return;
    try {
      const data = { nombre: metaForm.nombre.trim(), icono: metaForm.icono || '🎯', montoObjetivo: parseFloat(metaForm.montoObjetivo), moneda: metaForm.moneda, ...(metaForm.fechaLimite ? { fechaLimite: metaForm.fechaLimite } : {}), ...(!editingMetaId ? { montoActual: 0 } : {}) };
      if (editingMetaId) {
        await updateDoc(doc(db, 'usuarios', user.uid, 'metas_ahorro', editingMetaId), data);
        showToast('Meta actualizada', true);
      } else {
        await addDoc(collection(db, 'usuarios', user.uid, 'metas_ahorro'), data);
        showToast('Meta creada', true);
      }
      setShowMetaModal(false); setEditingMetaId(null); setMetaForm({ nombre: '', icono: '🎯', montoObjetivo: '', moneda: 'ARS', fechaLimite: '' });
    } catch (e) { console.error(e); showToast('Error al guardar la meta'); }
  }

  async function deleteMetaAhorro(id: string) {
    if (!user?.uid) return;
    try { await deleteDoc(doc(db, 'usuarios', user.uid, 'metas_ahorro', id)); }
    catch (e) { console.error(e); showToast('Error al eliminar la meta'); }
  }

  async function aportarAMeta() {
    if (!user?.uid || !aportarMetaId || !aportarMonto) return;
    try {
      await updateDoc(doc(db, 'usuarios', user.uid, 'metas_ahorro', aportarMetaId), { montoActual: increment(parseFloat(aportarMonto)) });
      showToast('Aporte registrado', true);
      setShowAportarModal(false); setAportarMetaId(null); setAportarMonto('');
    } catch (e) { console.error(e); showToast('Error al registrar el aporte'); }
  }

  // ── Auth states ───────────────────────────────────────────────────────────

  if (authLoading) return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
      <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
        <CheckCircle2 className="w-8 h-8 text-blue-600" />
      </motion.div>
    </div>
  );

  if (!user) return <LoginScreen onLogin={() => signInWithPopup(auth, new GoogleAuthProvider())} />;

  if (errorCarga && !dataReady) return (
    <ErrorCarga codigo={errorCarga.codigo} onReintentar={() => setReintentoCarga(n => n + 1)} onCerrarSesion={cerrarSesion} />
  );

  if (!dataReady) return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-3">
      <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}>
        <CheckCircle2 className="w-8 h-8 text-blue-600" />
      </motion.div>
      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Cargando tu personaje…</p>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface text-on-surface relative overflow-hidden">

      {/* ── Ambient orbs (solo dark mode) ── */}
      <div className="pointer-events-none fixed inset-0 z-0 hidden dark:block">
        <div className="absolute -top-40 -left-40 w-80 h-80 rounded-full bg-tertiary/8 blur-3xl" />
        <div className="absolute top-1/3 -right-32 w-72 h-72 rounded-full bg-primary-container/8 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 w-96 h-64 rounded-full bg-secondary/5 blur-3xl" />
      </div>

      {/* ── Error de un listener con la app ya cargada ── */}
      {errorCarga && (
        <ErrorCarga banner codigo={errorCarga.codigo} onReintentar={() => setReintentoCarga(n => n + 1)} onCerrarSesion={cerrarSesion} />
      )}

      {/* ── Toast ── */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 16 }}
            className={cn(
              'fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl shadow-lg text-sm font-semibold text-white pointer-events-none',
              toast.ok ? 'bg-emerald-600' : 'bg-red-600'
            )}
          >
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Confirm modal ── */}
      <Modal open={!!confirmModal} onClose={() => setConfirmModal(null)}>
        <ModalHeader title="Confirmar acción" onClose={() => setConfirmModal(null)} />
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">{confirmModal?.msg}</p>
        <div className="flex gap-3">
          <button onClick={() => setConfirmModal(null)}
            className="flex-1 py-3 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-all">
            Cancelar
          </button>
          <button onClick={() => { confirmModal?.onOk(); setConfirmModal(null); }}
            className="flex-1 py-3 bg-red-500 text-white rounded-xl text-sm font-black hover:bg-red-600 transition-all shadow-lg shadow-red-500/20">
            Confirmar
          </button>
        </div>
      </Modal>

      {/* ── Modal: Nueva / Editar transacción ── */}
      <Modal open={showTxModal} onClose={closeTxModal} className="space-y-4">
        <ModalHeader
          title={<><Wallet className="w-5 h-5 text-emerald-600" />{editingTxId ? 'Editar transacción' : 'Nueva transacción'}</>}
          onClose={closeTxModal}
        />
              <div className="flex bg-slate-100 dark:bg-slate-800 rounded-xl p-1 gap-1">
                {(['gasto', 'ingreso'] as const).map(t => (
                  <button key={t} onClick={() => setTxForm(f => ({ ...f, tipo: t, categoria: '' }))}
                    className={cn('flex-1 py-2 rounded-lg text-xs font-black uppercase tracking-wide transition-all',
                      txForm.tipo === t ? (t === 'ingreso' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-red-500 text-white shadow-sm') : 'text-slate-500')}>
                    {t === 'gasto' ? '↓ Gasto' : '↑ Ingreso'}
                  </button>
                ))}
              </div>
              <input placeholder="Descripción" value={txForm.descripcion} onChange={e => setTxForm(f => ({ ...f, descripcion: e.target.value }))}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors" />
              <div className="flex gap-3">
                <input type="number" placeholder="Monto" value={txForm.monto} onChange={e => setTxForm(f => ({ ...f, monto: e.target.value }))}
                  className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors" />
                <select value={txForm.moneda} onChange={e => setTxForm(f => ({ ...f, moneda: e.target.value as Moneda }))}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors">
                  {Object.entries(MONEDA_META).map(([code, m]) => (
                    <option key={code} value={code}>{m.flag} {code}</option>
                  ))}
                </select>
              </div>
              <select value={txForm.categoria} onChange={e => setTxForm(f => ({ ...f, categoria: e.target.value }))}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors">
                <option value="">Categoría (opcional)</option>
                {(txForm.tipo === 'ingreso' ? CATEGORIAS_INGRESO : CATEGORIAS_GASTO).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <input type="date" value={txForm.fecha} onChange={e => setTxForm(f => ({ ...f, fecha: e.target.value }))}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors" />
              <button onClick={saveTransaccion} disabled={!txForm.descripcion.trim() || !txForm.monto}
                className="w-full py-3 bg-emerald-600 text-white rounded-xl text-sm font-black hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-emerald-500/20">
                {editingTxId ? 'Actualizar' : 'Guardar'}
              </button>
      </Modal>

      {/* ── Modal: Configurar sueldo ── */}
      <Modal open={showSueldoModal} onClose={() => setShowSueldoModal(false)} className="space-y-4">
        <ModalHeader
          title={<><span className="text-lg">💰</span> Sueldo esperado</>}
          onClose={() => setShowSueldoModal(false)}
        />
        <p className="text-xs text-slate-400">Configurá cuánto esperás cobrar este mes. Luego registrá cada pago parcial con "Cobrar parte" y la barra mostrará tu progreso.</p>
        <div className="flex gap-3">
          <input
            type="number"
            placeholder="Monto total del sueldo"
            value={sueldoForm.montoEsperado}
            onChange={e => setSueldoForm(f => ({ ...f, montoEsperado: e.target.value }))}
            className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors"
          />
          <select
            value={sueldoForm.moneda}
            onChange={e => setSueldoForm(f => ({ ...f, moneda: e.target.value as Moneda }))}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors"
          >
            {Object.entries(MONEDA_META).map(([code, m]) => (
              <option key={code} value={code}>{m.flag} {code}</option>
            ))}
          </select>
        </div>
        <button
          onClick={saveSueldoMeta}
          disabled={!sueldoForm.montoEsperado || parseFloat(sueldoForm.montoEsperado) <= 0}
          className="w-full py-3 bg-emerald-600 text-white rounded-xl text-sm font-black hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-emerald-500/20"
        >
          Guardar
        </button>
      </Modal>

      {/* ── Modal: Presupuesto ── */}
      <Modal open={showPresupModal} onClose={() => { setShowPresupModal(false); setEditingPresupId(null); }} className="space-y-4">
        <ModalHeader
          title={<><span className="text-lg">📊</span> {editingPresupId ? 'Editar presupuesto' : 'Nuevo presupuesto'}</>}
          onClose={() => { setShowPresupModal(false); setEditingPresupId(null); }}
        />
        <div>
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Categoría</label>
          <select value={presupForm.categoria} onChange={e => setPresupForm(f => ({ ...f, categoria: e.target.value }))}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors">
            <option value="">— Elegí una categoría</option>
            {(editingPresupId
              ? CATEGORIAS_GASTO
              : CATEGORIAS_GASTO.filter(c => !fsPresupuestos.some(p => p.mes === txMesFilter && p.categoria === c && p.id !== editingPresupId))
            ).map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex gap-3">
          <input type="number" placeholder="Monto límite" value={presupForm.monto} onChange={e => setPresupForm(f => ({ ...f, monto: e.target.value }))}
            className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors" />
          <select value={presupForm.moneda} onChange={e => setPresupForm(f => ({ ...f, moneda: e.target.value as Moneda }))}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors">
            {Object.entries(MONEDA_META).map(([code, m]) => <option key={code} value={code}>{m.flag} {code}</option>)}
          </select>
        </div>
        <button onClick={savePresupuesto} disabled={!presupForm.categoria || !presupForm.monto || parseFloat(presupForm.monto) <= 0}
          className="w-full py-3 bg-emerald-600 text-white rounded-xl text-sm font-black hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-emerald-500/20">
          {editingPresupId ? 'Actualizar' : 'Guardar'}
        </button>
      </Modal>

      {/* ── Modal: Meta de ahorro ── */}
      <Modal open={showMetaModal} onClose={() => { setShowMetaModal(false); setEditingMetaId(null); }} className="space-y-4">
        <ModalHeader
          title={<><span className="text-lg">🏦</span> {editingMetaId ? 'Editar meta' : 'Nueva meta de ahorro'}</>}
          onClose={() => { setShowMetaModal(false); setEditingMetaId(null); }}
        />
        <div className="flex gap-3">
          <input type="text" placeholder="Emoji" value={metaForm.icono} onChange={e => setMetaForm(f => ({ ...f, icono: e.target.value }))}
            className="w-14 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-center text-lg focus:outline-none focus:border-emerald-500 transition-colors" />
          <input type="text" placeholder="Nombre de la meta" value={metaForm.nombre} onChange={e => setMetaForm(f => ({ ...f, nombre: e.target.value }))}
            className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors" />
        </div>
        <div className="flex gap-3">
          <input type="number" placeholder="Monto objetivo" value={metaForm.montoObjetivo} onChange={e => setMetaForm(f => ({ ...f, montoObjetivo: e.target.value }))}
            className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors" />
          <select value={metaForm.moneda} onChange={e => setMetaForm(f => ({ ...f, moneda: e.target.value as Moneda }))}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors">
            {Object.entries(MONEDA_META).map(([code, m]) => <option key={code} value={code}>{m.flag} {code}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Fecha límite (opcional)</label>
          <input type="date" value={metaForm.fechaLimite} onChange={e => setMetaForm(f => ({ ...f, fechaLimite: e.target.value }))}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors" />
        </div>
        <button onClick={saveMetaAhorro} disabled={!metaForm.nombre.trim() || !metaForm.montoObjetivo || parseFloat(metaForm.montoObjetivo) <= 0}
          className="w-full py-3 bg-emerald-600 text-white rounded-xl text-sm font-black hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-emerald-500/20">
          {editingMetaId ? 'Actualizar' : 'Crear meta'}
        </button>
      </Modal>

      {/* ── Modal: Aportar a meta ── */}
      <Modal open={showAportarModal} onClose={() => { setShowAportarModal(false); setAportarMetaId(null); setAportarMonto(''); }} className="space-y-4">
        <ModalHeader
          title={<><span className="text-lg">{fsMetas.find(m => m.id === aportarMetaId)?.icono ?? '🎯'}</span> Aportar a: {fsMetas.find(m => m.id === aportarMetaId)?.nombre ?? ''}</>}
          onClose={() => { setShowAportarModal(false); setAportarMetaId(null); setAportarMonto(''); }}
        />
        {(() => {
          const meta = fsMetas.find(m => m.id === aportarMetaId);
          const mon  = MONEDA_META[meta?.moneda ?? 'ARS'] ?? MONEDA_META['ARS'];
          return meta ? (
            <p className="text-xs text-slate-400">Actual: <span className="font-black text-slate-700 dark:text-slate-200">{mon.symbol} {meta.montoActual.toLocaleString('es-AR')}</span> / Objetivo: <span className="font-black text-slate-700 dark:text-slate-200">{mon.symbol} {meta.montoObjetivo.toLocaleString('es-AR')}</span></p>
          ) : null;
        })()}
        <input type="number" autoFocus placeholder="Monto a aportar" value={aportarMonto} onChange={e => setAportarMonto(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && aportarMonto) aportarAMeta(); }}
          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-colors" />
        <button onClick={aportarAMeta} disabled={!aportarMonto || parseFloat(aportarMonto) <= 0}
          className="w-full py-3 bg-emerald-600 text-white rounded-xl text-sm font-black hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-lg shadow-emerald-500/20">
          Aportar
        </button>
      </Modal>

      {/* ── Stat-up overlay ── */}
      <AnimatePresence>
        {levelUpEvent && (
          <motion.div
            className="fixed inset-0 z-[60] flex items-center justify-center pointer-events-none"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          >
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 1.1, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              onAnimationComplete={() => { setTimeout(() => setLevelUpEvent(null), 2200); }}
              className="px-10 py-8 rounded-3xl backdrop-blur-xl bg-black/80 border border-white/20 text-center shadow-2xl"
            >
              <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">{STAT_META[levelUpEvent.stat].name}</p>
              <p className="text-6xl font-black text-white mb-1">NIVEL {levelUpEvent.newLevel}</p>
              <p className="text-emerald-400 font-bold">+{levelUpEvent.xp} XP</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Backdrop mobile ── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-[45] md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Sidebar ── */}
      <aside className={cn(
        'bg-surface-container-low/95 backdrop-blur-xl shadow-[4px_0_24px_rgba(0,0,0,0.35)] flex flex-col fixed h-full z-50 md:z-30 transition-all duration-300 overflow-hidden',
        sidebarOpen
          ? 'translate-x-0 w-64'
          : '-translate-x-full md:translate-x-0 w-64 md:w-16'
      )}>
        {/* Logo + toggle */}
        <div className={cn('flex items-center shrink-0', sidebarOpen ? 'p-4 gap-3 justify-between' : 'p-3 justify-center')}>
          {sidebarOpen && (
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 shrink-0 rounded-xl bg-surface-container-high flex items-center justify-center text-primary shadow-[0_0_12px_rgba(77,142,255,0.25)]">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="font-extrabold text-base leading-none tracking-tight text-on-surface">QUESTFLOW</h1>
                <p className="font-label text-[10px] font-semibold text-secondary uppercase tracking-widest mt-1">Nv.{heroLevel} · Héroe</p>
              </div>
            </div>
          )}
          <button
            onClick={() => setSidebarOpen(v => !v)}
            className="shrink-0 p-1.5 rounded-lg text-outline hover:text-primary hover:bg-surface-container-high transition-all"
            title={sidebarOpen ? 'Colapsar' : 'Expandir'}
          >
            <ChevronRight className={cn('w-4 h-4 transition-transform duration-300 hidden md:block', sidebarOpen && 'rotate-180')} />
            <X className="w-4 h-4 md:hidden" />
          </button>
        </div>

        {/* Nav items */}
        <nav className={cn('flex-1 mt-2 space-y-1 overflow-y-auto', sidebarOpen ? 'px-3' : 'px-2')}>
          {NAV.map(item => (
            <button key={item.id} onClick={() => { setTab(item.id); if (window.innerWidth < 768) setSidebarOpen(false); }}
              title={!sidebarOpen ? item.label : undefined}
              className={cn(
                'relative w-full flex items-center rounded-lg transition-all duration-200 group',
                sidebarOpen ? 'gap-3 px-4 py-2.5' : 'justify-center px-2 py-2.5',
                tab === item.id
                  ? 'bg-surface-container-high text-primary before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-full before:bg-primary-container'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              )}>
              <span className={cn('shrink-0', tab === item.id ? 'text-primary' : 'group-hover:text-primary transition-colors')}>{item.icon}</span>
              {sidebarOpen && <span className="font-semibold text-sm">{item.label}</span>}
            </button>
          ))}
        </nav>

        {/* Footer */}
        <div className={cn('shrink-0', sidebarOpen ? 'p-4' : 'p-2')}>
          {sidebarOpen && (
            <div className="bg-surface-container rounded-xl p-4 mb-4 relative overflow-hidden group">
              <div className="relative z-10">
                <p className="font-label text-[10px] font-semibold text-secondary uppercase tracking-widest mb-1">XP del héroe</p>
                <div className="flex justify-between items-end mb-2 font-label tabular-nums">
                  <span className="text-xs font-semibold text-on-surface">{xpInLevel} XP</span>
                  <span className="text-[10px] text-outline">/ {heroXpForNext}</span>
                </div>
                <ProgressBar value={xpInLevel} max={heroXpForNext} color="bg-secondary" className="h-1.5" />
              </div>
              <Sword className="absolute -right-4 -bottom-4 w-20 h-20 text-secondary/10 group-hover:rotate-12 transition-transform duration-500" />
            </div>
          )}
          <div className={cn('flex items-center', sidebarOpen ? 'gap-3' : 'flex-col gap-2')}>
            {fotoPerfil
              ? <img src={fotoPerfil} alt="" referrerPolicy="no-referrer" className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-primary/60" />
              : <div className="h-9 w-9 shrink-0 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm">{initials}</div>
            }
            {sidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate">{user.displayName}</p>
                <p className="text-[10px] text-outline truncate">{user.email}</p>
              </div>
            )}
            <button onClick={pedirCerrarSesion} aria-label="Cerrar sesión" title="Cerrar sesión"
              className="shrink-0 p-2.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-surface-container-high transition-colors">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Bottom Nav (mobile only) ── */}
      <nav className="fixed bottom-0 inset-x-0 z-40 md:hidden">
        <div className="bg-surface-container-low/90 backdrop-blur-xl shadow-[0_-4px_24px_rgba(0,0,0,0.45)] flex items-stretch h-16 px-1 pb-[env(safe-area-inset-bottom)]">
          {NAV.filter(n => ['dashboard', 'habits', 'missions', 'gym', 'attributes'].includes(n.id)).map(item => (
            <button
              key={item.id}
              onClick={() => { setTab(item.id); setSidebarOpen(false); }}
              className={cn(
                'relative flex flex-col items-center justify-center gap-0.5 flex-1 py-2 mx-0.5 rounded-xl transition-all',
                tab === item.id ? 'text-secondary' : 'text-on-surface-variant'
              )}
            >
              {tab === item.id && (
                <motion.div
                  layoutId="mobile-tab-indicator"
                  className="absolute inset-0 bg-secondary/10 rounded-xl"
                  transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                />
              )}
              <span className="relative z-10">{item.icon}</span>
              <span className="relative z-10 font-label text-[10px] font-semibold tracking-wide leading-none">
                {item.label.split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      </nav>

      {/* ── Main ── */}
      {/* min-w-0: sin esto el main crece al ancho de su contenido y el celular corta el costado derecho */}
      <main className={cn('flex-1 min-w-0 p-4 md:p-8 pb-24 md:pb-8 transition-all duration-300', sidebarOpen ? 'ml-0 md:ml-64' : 'ml-0 md:ml-16')}>
        <header className="flex justify-between items-center mb-6 md:mb-8 gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {/* Hamburger — solo mobile */}
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menú"
              className="md:hidden shrink-0 p-2 rounded-lg bg-surface-container text-on-surface-variant"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="font-label text-secondary font-semibold text-[11px] md:text-xs uppercase tracking-widest truncate">{pageSub[tab]}</p>
              <h2 className="text-2xl md:text-4xl font-extrabold tracking-tight mt-0.5 truncate text-on-surface">{PAGE_TITLE[tab]}</h2>
            </div>
          </div>
          <div className="flex items-center gap-2 md:gap-4 shrink-0">
            <div className="relative hidden md:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="text" placeholder="Buscar quests…" aria-label="Buscar" className="pl-10 pr-4 py-2 bg-surface-container-lowest border border-outline/30 rounded-lg text-sm placeholder:text-outline focus:outline-none focus:border-primary focus:ring-[3px] focus:ring-primary-container/25 w-64" />
            </div>
            <div className="relative">
              <button onClick={() => setShowNotifications(v => !v)} aria-label="Notificaciones" className="relative p-2 bg-surface-container rounded-lg hover:bg-surface-container-high transition-colors">
                <Bell className="w-5 h-5 text-on-surface-variant" />
                {(habitsToday.length - done) > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-black rounded-full flex items-center justify-center">
                    {habitsToday.length - done}
                  </span>
                )}
              </button>
              {showNotifications && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowNotifications(false)} />
                  <div className="absolute right-0 top-full mt-2 w-[min(320px,calc(100vw-2rem))] bg-surface-container-high/95 backdrop-blur-xl border border-white/5 rounded-xl shadow-2xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">Notificaciones</h3>
                      <button onClick={() => setShowNotifications(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg leading-none">×</button>
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {/* Hábitos pendientes */}
                      {(() => {
                        const pendientes = habitsToday.filter(h => !h.completed);
                        if (pendientes.length === 0) return null;
                        return (
                          <div className="p-3">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
                              Quests pendientes — {pendientes.length}
                            </p>
                            <div className="space-y-1.5">
                              {pendientes.map(h => (
                                <div key={h.id} onClick={() => { setShowNotifications(false); setTab('habits'); }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-900/20 cursor-pointer group transition-colors">
                                  <span className="text-base shrink-0">{h.icon}</span>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 truncate">{h.name}</p>
                                    <p className="text-[10px] text-slate-400 dark:text-slate-500">{h.attribute} · +{h.xpValue} XP</p>
                                  </div>
                                  <span className="text-[10px] text-blue-400 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">→</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                      {/* Tareas pendientes de hoy */}
                      {(() => {
                        const tareasHoy = filterTasks(new Date()).filter(t => !t.completed);
                        if (tareasHoy.length === 0) return null;
                        return (
                          <div className="p-3 border-t border-slate-100 dark:border-slate-800">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
                              Tareas de hoy — {tareasHoy.length}
                            </p>
                            <div className="space-y-1.5">
                              {tareasHoy.map(t => (
                                <div key={t.id} onClick={() => { setShowNotifications(false); setTab('calendar'); }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-900/20 cursor-pointer group transition-colors">
                                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 truncate">{t.title}</p>
                                    {t.time && <p className="text-[10px] text-slate-400 dark:text-slate-500">{t.time}</p>}
                                  </div>
                                  <span className="text-[10px] text-blue-400 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">→</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                      {/* Estado vacío */}
                      {habitsToday.filter(h => !h.completed).length === 0 && filterTasks(new Date()).filter(t => !t.completed).length === 0 && (
                        <div className="py-10 flex flex-col items-center gap-2 text-slate-400">
                          <span className="text-3xl">✓</span>
                          <p className="text-sm font-semibold">Todo al día</p>
                          <p className="text-xs">No tenés pendientes por hoy.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <AnimatePresence mode="wait">

          {/* ══ DASHBOARD ══ */}
          {tab === 'dashboard' && (() => {
            const firstName   = user.displayName?.split(' ')[0] ?? 'héroe';
            const xpHoy       = habitsToday.filter(h => h.completed).reduce((s, h) => s + (h.xpValue ?? 20), 0);
            const mejorRacha  = fsHabitos.length ? Math.max(0, ...fsHabitos.map(h => calcStreak(h.completedDates ?? [], h.recurrence ?? 'daily'))) : 0;
            const pctHabitos  = Math.round((done / Math.max(habitsToday.length, 1)) * 100);
            const todayGCal   = gcalForDate(new Date());
            const agendaHoy   = [...todayEventos, ...todayGCal.map(g => ({ _gcal: true as const, id: g.id, titulo: g.summary ?? '(sin título)', hora: gcalTime(g) }))];
            // Épicas (misiones de primer nivel) que todavía no están completas.
            const misionesTop = (missions.id === 'root' ? missions.children ?? [] : [missions]).filter(m => m.progress < 100).slice(0, 3);
            const card        = 'rounded-xl bg-surface-container p-4 shadow-lg flex flex-col gap-4 relative overflow-hidden';
            const cardTitle   = 'text-base font-bold text-on-surface flex items-center gap-2 min-w-0 [&>svg]:shrink-0';
            const chip        = 'font-label text-[10px] font-semibold tracking-wide px-2 py-0.5 rounded-full whitespace-nowrap shrink-0';
            return (
            <motion.div key="dashboard" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-6">

              {/* Hero del personaje */}
              <section className={cn(card, 'shadow-xl')}>
                <div className="absolute -right-8 -top-8 w-32 h-32 bg-secondary/15 rounded-full blur-2xl pointer-events-none" />
                <div className="absolute -left-6 -bottom-6 w-28 h-28 bg-primary-container/15 rounded-full blur-2xl pointer-events-none" />
                <div className="relative z-10 flex items-center gap-4">
                  <button type="button" onClick={() => setTab('settings')} aria-label="Cambiar foto de perfil" title="Cambiar foto de perfil"
                    className="relative shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface">
                    {fotoPerfil
                      ? <img src={fotoPerfil} alt="" referrerPolicy="no-referrer" className="w-16 h-16 rounded-full object-cover ring-2 ring-secondary/60 shadow-[0_0_20px_rgba(78,222,163,0.35)]" />
                      : <div className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface font-extrabold text-xl shadow-[0_0_20px_rgba(78,222,163,0.35)]">{initials}</div>
                    }
                    <span className="absolute -bottom-1 -right-1 bg-secondary text-on-secondary font-label text-[10px] font-bold px-2 py-0.5 rounded-full shadow-md">Nv.{heroLevel}</span>
                  </button>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-xl font-bold text-on-surface truncate">¡Buenas, {firstName}! ⚡</span>
                    <p className="font-label text-xs text-secondary truncate">
                      {CLASS_META[heroClass]?.icon} {heroClass} · {RANK_META[heroRank]?.label ?? heroRank}
                    </p>
                    {(() => {
                      const nextLvl = RANK_META[heroRank]?.next;
                      if (nextLvl && nextLvl !== Infinity) {
                        const diff = nextLvl - mainLevelData.level;
                        return <p className="text-xs text-on-surface-variant truncate">{diff} nivel{diff !== 1 ? 'es' : ''} para {Object.entries(RANK_META).find(([,v]) => v.next === nextLvl)?.[0] ?? ''}-Rank. ¡Metele pata!</p>;
                      }
                      return <p className="text-xs text-warning truncate">👑 Rango máximo — Monarch</p>;
                    })()}
                  </div>
                </div>

                <div className="relative z-10 flex flex-col gap-1.5 bg-surface-container-lowest/80 p-2.5 rounded-lg">
                  <div className="flex justify-between items-baseline font-label text-xs tabular-nums">
                    <span className="text-on-surface font-semibold flex items-center gap-1">
                      <span className="text-secondary">✦</span> {xpInLevel} / {heroXpForNext} XP
                    </span>
                    <span className="text-on-surface-variant text-[10px]">Faltan {heroXpForNext - xpInLevel} XP para Nv. {heroLevel + 1}</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-container-high overflow-hidden">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${(xpInLevel / heroXpForNext) * 100}%` }} transition={{ duration: 1, ease: 'easeOut' }}
                      className="h-full bg-gradient-to-r from-secondary-container via-secondary to-primary-container rounded-full shadow-[0_0_12px_rgba(78,222,163,0.5)]" />
                  </div>
                </div>

                <div className="relative z-10 grid grid-cols-3 gap-2">
                  {[
                    { icon: '🔥', value: `${mejorRacha} días`, sub: 'Mejor racha',    color: 'text-secondary' },
                    { icon: '⚔️', value: `${done}/${habitsToday.length}`, sub: 'Quests de hoy', color: 'text-primary' },
                    { icon: '✦',  value: `+${xpHoy} XP`, sub: 'Ganado hoy',      color: 'text-tertiary' },
                  ].map(t => (
                    <div key={t.sub} className="flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2 px-2.5 py-2 rounded-lg bg-surface-container-high/80 min-w-0">
                      <span className="text-base sm:text-lg shrink-0 leading-none">{t.icon}</span>
                      <div className="flex flex-col min-w-0">
                        <span className={cn('font-label text-xs font-bold truncate tabular-nums', t.color)}>{t.value}</span>
                        <span className="font-label text-[10px] text-on-surface-variant truncate">{t.sub}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="relative z-10 flex items-center gap-3 px-3 py-2.5 rounded-lg bg-surface-container-lowest/80 focus-within:ring-[3px] focus-within:ring-primary-container/25">
                  <Target className="w-4 h-4 text-tertiary shrink-0" />
                  <input
                    type="text"
                    value={todayFocus}
                    onChange={e => { setTodayFocus(e.target.value); localStorage.setItem(`focus_${HOY}`, e.target.value); }}
                    placeholder="¿En qué te vas a enfocar hoy?"
                    className="flex-1 bg-transparent text-sm font-semibold placeholder:text-outline outline-none text-on-surface"
                  />
                </div>
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <BitacoraWidget onGuardar={guardarBitacora} />
                <RocasWidget
                  rocas={fsRocas.filter(r => r.semana === HOY.slice(0, 7))}
                  onAgregar={agregarRoca}
                  onActualizarProgreso={actualizarRocaProgreso}
                  onEliminar={eliminarRoca}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

                {/* Rueda de atributos */}
                <section className={card}>
                  <div className="flex justify-between items-center">
                    <h3 className={cardTitle}><TrendingUp className="w-5 h-5 text-secondary" /> Rueda de Atributos</h3>
                    <span className={cn(chip, 'text-tertiary bg-surface-container-highest')}>Hexágono RPG</span>
                  </div>
                  <div className="w-full h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
                        <defs>
                          <filter id="stat-glow"><feGaussianBlur stdDeviation="3" result="coloredBlur" /><feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
                        </defs>
                        <PolarGrid stroke="#313540" />
                        <PolarAngleAxis dataKey="subject" tick={{ fill: '#c2c6d6', fontSize: 10, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }} />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                        <Radar name="Stats" dataKey="A" stroke="#4edea3" fill="#4edea3" fillOpacity={0.28} strokeWidth={2.5}
                          isAnimationActive animationDuration={800} animationEasing="ease-out"
                          style={{ filter: 'url(#stat-glow)' }} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {FS_KEYS.map(k => {
                      const xp = fsStats?.[k]?.xp ?? 0;
                      const { level } = xpLevel(xp);
                      return (
                        <div key={k} className="flex items-center gap-2 p-2 rounded-lg bg-surface-container-high min-w-0">
                          <span className="text-primary shrink-0">{STAT_META[k].icon}</span>
                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-label text-[11px] font-bold text-on-surface truncate">{STAT_META[k].name}</span>
                              <span className="font-label text-[11px] font-bold text-secondary">L{level}</span>
                            </div>
                            <span className="font-label text-[10px] text-on-surface-variant tabular-nums">{xp} XP</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <button onClick={() => setTab('attributes')}
                    className="w-full py-2 px-3 rounded-lg bg-surface-container-high hover:bg-surface-bright transition-colors font-label text-xs font-semibold text-primary flex items-center justify-center gap-1 active:scale-[0.99]">
                    Ver desglose de Atributos <ChevronRight className="w-4 h-4" />
                  </button>
                </section>

                <div className="space-y-6">
                  {/* Hábitos de hoy */}
                  <section className={card}>
                    <div className="flex items-center justify-between">
                      <h3 className={cardTitle}><CheckCircle2 className="w-5 h-5 text-secondary" /> Hábitos de Hoy</h3>
                      <span className={cn(chip, 'text-secondary bg-surface-container-lowest font-bold')}>+{xpHoy} XP ganados</span>
                    </div>
                    <div className="flex flex-col gap-1.5 bg-surface-container-lowest p-2.5 rounded-lg">
                      <div className="flex justify-between items-center font-label text-xs">
                        <span className="text-on-surface tabular-nums">{done} de {habitsToday.length} completados ({pctHabitos}%)</span>
                        {habitsToday.length > 0 && (
                          <span className="text-secondary font-semibold text-[10px]">
                            {pctHabitos === 100 ? '¡Día perfecto!' : pctHabitos >= 50 ? '¡Buen ritmo!' : '¡Arrancá!'}
                          </span>
                        )}
                      </div>
                      <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
                        <div className="h-full bg-secondary rounded-full shadow-[0_0_10px_rgba(78,222,163,0.4)] transition-all duration-300" style={{ width: `${pctHabitos}%` }} />
                      </div>
                    </div>
                    {habitsToday.length === 0
                      ? <p className="text-xs text-on-surface-variant text-center py-4">Sin quests para hoy.</p>
                      : <div className="flex flex-col gap-2">
                          {habitsToday.map(h => {
                            const fh = fsHabitos.find(x => x.id === h.id);
                            const streak = fh ? calcStreak(fh.completedDates ?? [], fh.recurrence ?? 'daily') : 0;
                            return (
                              <button key={h.id} onClick={() => toggleHabit(h.id)}
                                className={cn('flex items-center gap-3 p-3 rounded-lg text-left transition-all active:scale-[0.99]',
                                  h.completed ? 'bg-surface-container-high/60' : 'bg-surface-container-high hover:bg-surface-bright')}>
                                <span className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all',
                                  h.completed ? 'bg-secondary text-on-secondary shadow-[0_0_10px_rgba(78,222,163,0.4)]' : 'bg-surface-container-lowest ring-[1.5px] ring-outline/60 text-transparent')}>
                                  <Check className="w-4 h-4" strokeWidth={3} />
                                </span>
                                <span className="flex flex-col min-w-0 flex-1">
                                  <span className={cn('text-sm font-semibold truncate', h.completed ? 'line-through text-on-surface-variant' : 'text-on-surface')}>{h.name}</span>
                                  <span className="flex items-center gap-2 font-label text-[10px]">
                                    <span className={cn('font-semibold', h.completed ? 'text-secondary' : 'text-primary')}>+{h.xpValue} XP {h.attribute}</span>
                                    {streak > 1 && <span className="text-on-surface-variant">· Racha 🔥 {streak}d</span>}
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                    }
                  </section>

                  {/* Agenda de hoy */}
                  <section className={card}>
                    <div className="flex items-center justify-between">
                      <h3 className={cardTitle}><CalendarIcon className="w-5 h-5 text-primary" /> Agenda de Hoy</h3>
                      <button onClick={() => { setEventoForm({ ...eventoVacio, fecha: HOY }); setModal('evento'); }}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-high hover:bg-surface-bright font-label text-[11px] font-semibold text-primary transition-colors">
                        <Plus className="w-3.5 h-3.5" /> Evento
                      </button>
                    </div>
                    {agendaHoy.length === 0
                      ? <div className="py-8 text-center rounded-lg bg-surface-container-lowest">
                          <CalendarDays className="w-10 h-10 text-surface-container-highest mx-auto mb-2" />
                          <p className="text-sm font-semibold text-on-surface-variant">Sin eventos para hoy</p>
                        </div>
                      : <div className="flex flex-col gap-2">
                          {agendaHoy.map(ev => {
                            const isGCal = '_gcal' in ev;
                            return (
                              <div key={ev.id} className="group/ev flex items-start gap-3 p-3 rounded-lg bg-surface-container-high relative">
                                <div className={cn('w-1 self-stretch rounded-full shrink-0', isGCal ? 'bg-secondary' : 'bg-primary')} />
                                <div className="flex flex-col min-w-0 flex-1">
                                  <span className={cn('font-label text-xs font-bold tabular-nums', isGCal ? 'text-secondary' : 'text-primary')}>{ev.hora || 'Todo el día'}</span>
                                  <p className="text-sm font-semibold text-on-surface truncate">{ev.titulo}</p>
                                  <span className="text-xs text-on-surface-variant">{isGCal ? 'Google Calendar' : 'Evento'}</span>
                                  {!isGCal && (ev.detalle || ev.origen) && (
                                    <DetalleOrigenPanel open={expandedItemId === ev.id} detalle={ev.detalle} origen={ev.origen} />
                                  )}
                                </div>
                                {!isGCal && (ev.detalle || ev.origen) && (
                                  <ExpandToggle open={expandedItemId === ev.id} onToggle={() => setExpandedItemId(expandedItemId === ev.id ? null : ev.id)} />
                                )}
                                {!isGCal && (
                                  <button onClick={() => deleteEvento(ev.id)} aria-label="Borrar evento"
                                    className="opacity-100 md:opacity-0 md:group-hover/ev:opacity-100 p-1.5 rounded-lg hover:bg-error-container/30 text-outline hover:text-error transition-all">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                    }
                  </section>
                </div>

                <div className="space-y-6">
                  {/* Misiones activas */}
                  <section className={card}>
                    <div className="flex items-center justify-between">
                      <h3 className={cardTitle}><Sword className="w-5 h-5 text-tertiary" /> Misiones Activas</h3>
                      <button onClick={() => setTab('missions')} className={cn(chip, 'text-secondary bg-surface-container-high hover:bg-surface-bright font-bold')}>Ver árbol →</button>
                    </div>
                    {misionesTop.length === 0
                      ? <p className="text-xs text-on-surface-variant text-center py-4">{fsMisiones.length === 0 ? 'Sin misiones activas.' : '¡Todas tus misiones están completas!'}</p>
                      : <div className="flex flex-col gap-3">
                          {misionesTop.map((m, i) => (
                            <MisionCard key={m.id} title={m.title} progress={m.progress} descripcion={m.descripcion} epica={i === 0} />
                          ))}
                        </div>
                    }
                  </section>

                  {/* XP semanal */}
                  <section className={card}>
                    <h3 className={cardTitle}><Zap className="w-5 h-5 text-primary" /> XP · últimos 14 días</h3>
                    <div className="h-28">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={xpPerDay}>
                          <XAxis dataKey="date" tick={{ fontSize: 9, fill: '#8c909f', fontFamily: 'Space Grotesk, sans-serif' }} tickFormatter={d => d.slice(5)} axisLine={false} tickLine={false} />
                          <YAxis hide />
                          <Line type="monotone" dataKey="xp" stroke="#4d8eff" strokeWidth={2.5} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </section>

                  {/* Logros */}
                  <section className={card}>
                    <div className="flex items-center justify-between">
                      <h3 className={cardTitle}><Trophy className="w-5 h-5 text-secondary" /> Botín &amp; Logros</h3>
                      <span className={cn(chip, 'text-tertiary bg-surface-container-highest')}>{logrosUnlocked.length} desbloqueados</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'primera_quest', icon: '⚔️', label: 'Primera Quest' },
                        { id: 'racha_7',       icon: '🔥', label: 'Racha 7 días'  },
                        { id: 'racha_30',      icon: '🔥', label: 'Racha 30 días' },
                        { id: 'nivel_5',       icon: '⭐', label: 'Nivel 5'       },
                        { id: 'nivel_10',      icon: '🌟', label: 'Nivel 10'      },
                        { id: 'primer_libro',  icon: '📚', label: 'Primer libro'  },
                        { id: 'primer_examen', icon: '🎓', label: 'Primer examen' },
                        { id: 'todos_hoy',     icon: '✅', label: 'Todas hoy'     },
                      ].map(l => {
                        const unlocked = logrosUnlocked.includes(l.id);
                        return (
                          <div key={l.id} title={l.label}
                            className={cn('flex flex-col items-center gap-1 p-2 rounded-lg text-center transition-all',
                              unlocked ? 'bg-tertiary/15 shadow-[0_0_20px_-4px_rgba(221,183,255,0.3)]' : 'bg-surface-container-lowest opacity-40 grayscale')}>
                            <span className="text-xl">{l.icon}</span>
                            <span className="font-label text-[9px] font-semibold text-on-surface-variant leading-tight">{l.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              </div>
            </motion.div>
            );
          })()}

          {/* ══ CALENDAR ══ */}
          {tab === 'calendar' && (
            <motion.div key="calendar" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <section className="bg-white dark:bg-slate-900 rounded-3xl p-4 md:p-8 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2 mb-4 md:mb-8">
                  <h3 className="text-lg md:text-xl font-black flex items-center gap-2 md:gap-3 whitespace-nowrap"><CalendarIcon className="w-5 h-5 md:w-6 md:h-6 text-blue-600" /> BATTLE LOG</h3>
                  <div className="flex gap-1 md:gap-2 items-center">
                    <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg" onClick={() => setSelDate(addDays(selDate, -7))}><ChevronRight className="w-4 h-4 rotate-180" /></button>
                    <span className="text-sm font-bold px-1 md:px-4 whitespace-nowrap">{format(selDate, 'MMMM yyyy')}</span>
                    <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg" onClick={() => setSelDate(addDays(selDate, 7))}><ChevronRight className="w-4 h-4" /></button>
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1 md:gap-3 mb-4 md:mb-8">
                  {eachDayOfInterval({ start: startOfWeek(selDate), end: addDays(startOfWeek(selDate), 6) }).map(day => (
                    <button key={day.toString()} onClick={() => setSelDate(day)}
                      className={cn('flex flex-col items-center p-1.5 md:p-4 rounded-xl md:rounded-2xl border transition-all',
                        isSameDay(day, selDate) ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-500/20' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 hover:border-blue-200'
                      )}>
                      <span className="text-[8px] md:text-[10px] font-black uppercase tracking-widest opacity-60 mb-0.5 md:mb-1">
                        <span className="md:hidden">{format(day, 'EEEEE')}</span>
                        <span className="hidden md:inline">{format(day, 'EEE')}</span>
                      </span>
                      <span className="text-sm md:text-lg font-black">{format(day, 'd')}</span>
                      {isToday(day) && <div className={cn('w-1 h-1 rounded-full mt-1', isSameDay(day, selDate) ? 'bg-white' : 'bg-blue-600')} />}
                    </button>
                  ))}
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">Quests para {format(selDate, 'EEEE, MMMM do')}</h4>
                    <button onClick={() => { setTaskForm(p => ({ ...p, date: isoDe(selDate) })); setModal('task'); }}
                      className="shrink-0 whitespace-nowrap flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors">
                      <Plus className="w-4 h-4" /> Nueva tarea
                    </button>
                  </div>
                  {(() => {
                    const tasks   = filterTasks(selDate);
                    const gcalDay = gcalForDate(selDate);
                    return tasks.length === 0 && gcalDay.length === 0 ? (
                      <div className="py-12 text-center border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-3xl">
                        <CalendarDays className="w-12 h-12 text-slate-200 dark:text-slate-800 mx-auto mb-4" />
                        <p className="text-sm font-bold text-slate-400">Sin quests para este día.</p>
                        <button onClick={() => { setTaskForm(p => ({ ...p, date: isoDe(selDate) })); setModal('task'); }}
                          className="mt-2 text-xs text-blue-500 font-bold hover:underline">+ Agregar tarea</button>
                      </div>
                    ) : (
                      <>
                        {tasks.map(task => {
                          const hasInfo  = !!(task.detalle || task.origen);
                          const expanded = expandedItemId === task.id;
                          return (
                          <div key={task.id}
                            className="group p-3 md:p-5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-blue-200 cursor-pointer"
                            onClick={() => toggleTask(task.id, selDate)}>
                            <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                              <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: task.color }} />
                              <span className="text-xs font-black text-slate-400 w-16">{task.time}</span>
                              <div>
                                <h4 className={cn('font-bold text-sm', task.completed && 'line-through text-slate-400')}>{task.title}</h4>
                                {task.recurrence !== 'once' && (
                                  <div className="flex items-center gap-1 text-[10px] text-blue-500 font-bold uppercase mt-0.5"><Repeat className="w-3 h-3" />{task.recurrence}</div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {hasInfo && <ExpandToggle open={expanded} onToggle={() => setExpandedItemId(expanded ? null : task.id)} />}
                              <button onClick={e => { e.stopPropagation(); deleteTask(task.id); }}
                                className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-400 hover:text-red-600 transition-all">
                                <Trash2 className="w-4 h-4" />
                              </button>
                              <div className={cn('w-8 h-8 rounded-xl border-2 flex items-center justify-center', task.completed ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 dark:border-slate-700')}>
                                {task.completed && <CheckCircle2 className="w-5 h-5" />}
                              </div>
                            </div>
                            </div>
                            {hasInfo && <DetalleOrigenPanel open={expanded} detalle={task.detalle} origen={task.origen} />}
                          </div>
                          );
                        })}
                        {gcalDay.map(ev => (
                          <div key={ev.id} className="flex items-center justify-between p-3 md:p-5 bg-emerald-50 dark:bg-emerald-900/10 rounded-2xl border border-emerald-100 dark:border-emerald-900/30">
                            <div className="flex items-center gap-4">
                              <div className="w-3 h-3 rounded-full bg-emerald-500 shrink-0" />
                              <span className="text-xs font-black text-slate-400 w-16">{gcalTime(ev)}</span>
                              <div>
                                <h4 className="font-bold text-sm">{ev.summary ?? '(sin título)'}</h4>
                                <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-widest mt-0.5">📅 Google Calendar</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </>
                    );
                  })()}
                </div>
              </section>
            </motion.div>
          )}

          {/* ══ GYM ══ */}
          {tab === 'gym' && (
            <motion.div key="gym" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-6 pb-32">

              <GymHeader userXp={Math.floor(fsStats?.fuerza?.xp || 0)} nextLevelXp={3000} badge="8d" />

              {/* Inner tabs */}
              <div className="flex bg-surface-container-low p-1 rounded-lg w-full md:w-fit">
                {([['entreno', 'Entrenamientos', <Dumbbell className="w-4 h-4" />], ['comida', 'Alimentación', <Utensils className="w-4 h-4" />]] as const).map(([id, label, icon]) => (
                  <button key={id} onClick={() => setGymInnerTab(id as 'entreno' | 'comida')}
                    className={cn('flex flex-1 md:flex-none items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wide transition-all',
                      gymInnerTab === id ? 'bg-primary-container/15 text-primary' : 'text-on-surface-variant hover:text-on-surface')}>
                    {icon}{label}
                  </button>
                ))}
              </div>

              {gymInnerTab === 'entreno' && (() => {
                const todayNum = getDay(new Date());
                const todayRutina = fsRutinas.find(r => r.diasSemana?.includes(todayNum));
                const todayEjercicios = todayRutina?.ejercicios || [];
                const completedExercises = todayEjercicios.filter(e => e.lastCompletedDate === HOY).length;
                const totalExercises = todayEjercicios.length;

                return (
                  <div className="space-y-4">
                    {/* Hero de sesión */}
                    <GymSessionHero
                      rutina={todayRutina}
                      musclesActive={todayRutina ? getMuscles(todayRutina.nombre) : undefined}
                      exercisesTotal={totalExercises}
                      exercisesCompleted={completedExercises}
                      xpGain={todayRutina ? 78 : undefined}
                    />

                    {todayRutina && (
                      <>
                        {/* Rutina Programada & Timer */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <GymProgrammedRoutine stage={todayRutina.nombre} version={todayRutina.version} />
                          <GymRestTimer
                            seconds={Math.floor(gymRestTimer / 1000)}
                            onAdd={() => setGymRestTimer(t => t + 50000)}
                            onSkip={() => setGymRestTimer(0)}
                          />
                        </div>

                        {/* Ejercicios */}
                        <GymExerciseList
                          ejercicios={todayEjercicios}
                          onUpdateSets={(ejId, sets) => updateEjercicioSets(todayRutina.id, ejId, sets)}
                          onAddSet={(ejId) => {
                            const newSets = [...(todayEjercicios.find(e => e.id === ejId)?.setsLog || [])];
                            newSets.push({ peso: 0, reps: 0, done: false });
                            updateEjercicioSets(todayRutina.id, ejId, newSets);
                          }}
                        />
                      </>
                    )}

                    {/* Rutinas Semanales */}
                    <GymWeeklyRoutines rutinas={fsRutinas} />

                    {/* Botón Terminar Rutina (sticky) */}
                    {todayRutina && (
                      <button
                        onClick={() => todayRutina && toggleEjercicio(todayRutina.id, todayEjercicios[0]?.id || '')}
                        className="fixed bottom-20 left-4 right-4 md:bottom-8 md:left-auto md:right-8 w-auto px-6 py-4 bg-secondary text-on-secondary font-bold rounded-lg shadow-lg hover:opacity-90 transition flex items-center justify-center gap-2"
                      >
                        📋 Terminar Rutina (+75 XP Fuerza)
                      </button>
                    )}
                  </div>
                );
              })()}

              {gymInnerTab === 'comida' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-black tracking-tight uppercase flex items-center gap-3">
                      <Utensils className="w-6 h-6 text-orange-500" /> ALIMENTACIÓN
                    </h3>
                    <button onClick={() => { setHabitForm({ nombre: '', stat: 'fuerza', recurrence: 'daily', diasSemana: [] }); setModal('habit'); }}
                      className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-xl text-xs font-bold hover:opacity-90 shadow-md shadow-orange-500/20">
                      <Plus className="w-4 h-4" /> Nuevo hábito
                    </button>
                  </div>

                  {/* ── Plan de Volumen ── */}
                  <div className="bg-gradient-to-br from-orange-950/60 via-slate-900 to-slate-900 rounded-3xl border border-orange-900/40 overflow-hidden">
                    <div className="px-6 pt-5 pb-3">
                      <div className="flex items-center gap-3 mb-1">
                        <span className="text-2xl">🔥</span>
                        <div>
                          <h4 className="font-black text-lg text-white tracking-tight">Plan de Volumen — 2da Etapa</h4>
                          <p className="text-xs text-orange-300/80">~3000 kcal · Superávit +400 kcal</p>
                        </div>
                      </div>
                    </div>
                    {/* Macros */}
                    <div className="grid grid-cols-3 gap-px bg-orange-900/20 border-t border-b border-orange-900/30 mb-0">
                      {[['🥩 Proteína', '180 g', 'bg-red-900/30', 'text-red-300'], ['🍚 Carbos', '350 g', 'bg-amber-900/30', 'text-amber-300'], ['🥑 Grasas', '80 g', 'bg-green-900/30', 'text-green-300']].map(([label, val, bg, color]) => (
                        <div key={label as string} className={cn('flex flex-col items-center py-3', bg as string)}>
                          <p className="text-xs text-slate-400 mb-0.5">{label as string}</p>
                          <p className={cn('text-xl font-black', color as string)}>{val as string}</p>
                        </div>
                      ))}
                    </div>
                    {/* Comidas */}
                    <div className="divide-y divide-orange-900/20">
                      {([
                        { hora: '07:00', nombre: 'Desayuno', emoji: '🌅', items: ['4 huevos revueltos con avena (80 g)', '2 tostadas integrales con mantequilla de maní', '1 banana + café'], kcal: 620, p: 38, c: 72, g: 20 },
                        { hora: '10:30', nombre: 'Colación AM', emoji: '🥛', items: ['Batido: 40 g proteína en polvo + 250 ml leche + 1 banana + 30 g avena'], kcal: 480, p: 45, c: 58, g: 8 },
                        { hora: '13:00', nombre: 'Almuerzo', emoji: '🍗', items: ['200 g pollo/carne magra', '200 g arroz cocido o 300 g papa', 'Ensalada con aceite de oliva'], kcal: 680, p: 48, c: 80, g: 16 },
                        { hora: '16:30', nombre: 'Pre-Entreno', emoji: '⚡', items: ['1 fruta grande (manzana/banana)', '40 g arroz cakes o 2 tostadas', 'Creatina 5 g + cafeína (opcional)'], kcal: 280, p: 6, c: 62, g: 2 },
                        { hora: '19:30', nombre: 'Post-Entreno', emoji: '💪', items: ['40 g proteína en polvo con agua', '200 g arroz o 400 g papa', 'Verduras a elección'], kcal: 520, p: 45, c: 70, g: 5 },
                        { hora: '22:00', nombre: 'Cena', emoji: '🌙', items: ['200 g salmón / atún / carne roja magra', '2 huevos', 'Verduras salteadas + aceite de oliva (20 g)'], kcal: 420, p: 48, c: 8, g: 29 },
                      ] as const).map(comida => (
                        <div key={comida.hora} className="flex gap-3 px-5 py-4">
                          <div className="shrink-0 text-center w-12">
                            <p className="text-lg leading-none mb-1">{comida.emoji}</p>
                            <p className="text-[9px] font-black text-slate-500">{comida.hora}</p>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-black text-sm text-white mb-1">{comida.nombre} <span className="text-orange-400 font-bold text-xs ml-1">{comida.kcal} kcal</span></p>
                            <ul className="space-y-0.5">
                              {comida.items.map((item, i) => (
                                <li key={i} className="text-xs text-slate-400 flex gap-1.5"><span className="text-orange-500/60 shrink-0">·</span>{item}</li>
                              ))}
                            </ul>
                            <div className="flex gap-3 mt-2">
                              <span className="text-[10px] text-red-400 font-bold">P {comida.p}g</span>
                              <span className="text-[10px] text-amber-400 font-bold">C {comida.c}g</span>
                              <span className="text-[10px] text-green-400 font-bold">G {comida.g}g</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="px-5 py-3 border-t border-orange-900/20">
                      <p className="text-[10px] text-slate-500 leading-relaxed">
                        💧 Agua: mínimo 3 L/día · 🧂 Creatina: 5 g/día con comida · Ajustá las cantidades según tu peso y TDEE real.
                      </p>
                    </div>
                  </div>

                  {/* Hábitos STR */}
                  {habits.filter(h => h.stat === 'fuerza').length > 0 && (
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">Hábitos de Fuerza</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {habits.filter(h => h.stat === 'fuerza').map(h => (
                          <motion.div key={h.id} layout
                            className={cn('group relative flex items-center gap-5 p-6 rounded-2xl border-2 cursor-pointer transition-all',
                              h.completed ? 'border-orange-200 dark:border-orange-900/40 bg-orange-50/50 dark:bg-orange-900/10'
                                          : 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-orange-200')}
                            onClick={() => toggleHabit(h.id)}>
                            <div className={cn('w-14 h-14 rounded-2xl flex items-center justify-center shrink-0',
                              h.completed ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-400')}>
                              <div className="scale-150">{h.icon}</div>
                            </div>
                            <div className="flex-1">
                              <p className={cn('font-black text-base', h.completed && 'line-through text-slate-400')}>{h.name}</p>
                              <p className="text-[10px] font-bold text-orange-500 mt-1 uppercase tracking-widest">STR · {h.attribute}</p>
                            </div>
                            <div className={cn('w-8 h-8 rounded-xl border-2 flex items-center justify-center shrink-0',
                              h.completed ? 'bg-orange-500 border-orange-500 text-white' : 'border-slate-200 dark:border-slate-700')}>
                              {h.completed && <CheckCircle2 className="w-5 h-5" />}
                            </div>
                            <button onClick={e => { e.stopPropagation(); deleteHabit(h.id); }}
                              className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-400 hover:text-red-600 transition-all">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* ══ ATTRIBUTES ══ */}
          {/* eslint-disable-next-line react-hooks/refs -- falso positivo: el bloque solo pasa handlers que leen refs en eventos, no en el render; desaparece al partir App.tsx (ADR-0005) */}
          {tab === 'attributes' && (() => {
            const meta   = STAT_META[attrStat];
            const stat   = stats.find(s => s.shortName === meta.shortName)!;
            const linked = habits.filter(h => h.stat === attrStat);
            return (
              <motion.div key="attributes" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">

                {/* ── Stat tabs ── */}
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                  {FS_KEYS.map(k => {
                    const m = STAT_META[k];
                    const active = k === attrStat;
                    return (
                      <button key={k} onClick={() => setAttrStat(k)}
                        className={cn('flex flex-col items-center gap-1 px-4 py-3 rounded-2xl border-2 transition-all shrink-0',
                          active ? `${m.color} border-transparent text-white shadow-lg` : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:border-slate-300')}>
                        <span className="w-5 h-5">{m.icon}</span>
                        <span className="text-[9px] font-black uppercase tracking-widest">{m.shortName}</span>
                      </button>
                    );
                  })}
                </div>

                {/* ── Stat header ── */}
                {(() => {
                  const totalXp = fsStats?.[attrStat]?.xp ?? 0;
                  const xpNextLevel = stat ? (stat.level * 100) : 100;
                  return (
                    <div className={cn('rounded-3xl p-6 text-white', meta.color)}>
                      <div className="flex items-center gap-4 mb-5">
                        <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                          <span className="scale-150">{meta.icon}</span>
                        </div>
                        <div className="flex-1">
                          <h2 className="text-2xl font-black uppercase tracking-tight">{meta.name}</h2>
                          <p className="text-white/70 text-xs font-bold uppercase tracking-widest">Nivel {stat?.level ?? 1}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-3xl font-black leading-none">{totalXp}</p>
                          <p className="text-white/60 text-[10px] font-bold mt-0.5">XP total</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 mb-1.5">
                        <span className="text-white/60 text-[10px] font-bold">{stat?.value ?? 0}/100</span>
                        <div className="flex-1 h-2.5 bg-white/20 rounded-full overflow-hidden">
                          <motion.div initial={{ width: 0 }} animate={{ width: `${stat?.value ?? 0}%` }}
                            transition={{ duration: 0.8, ease: 'easeOut' }} className="h-full bg-white rounded-full" />
                        </div>
                        <span className="text-white/60 text-[10px] font-bold">Lv.{(stat?.level ?? 1) + 1}</span>
                      </div>
                      <p className="text-white/60 text-xs">{xpNextLevel - totalXp} XP para siguiente nivel · {meta.description}</p>
                      <div className="flex gap-3 mt-4">
                        <div className="flex-1 bg-white/10 rounded-2xl p-3 text-center">
                          <p className="text-white font-black text-lg leading-none">{linked.length}</p>
                          <p className="text-white/60 text-[9px] font-bold uppercase tracking-widest mt-0.5">Quests</p>
                        </div>
                        {attrStat === 'fuerza' && (
                          <div className="flex-1 bg-white/10 rounded-2xl p-3 text-center">
                            <p className="text-white font-black text-lg leading-none">
                              {fsRutinas.reduce((s, r) => s + (r.ejercicios?.length ?? 0), 0)}
                            </p>
                            <p className="text-white/60 text-[9px] font-bold uppercase tracking-widest mt-0.5">Ejercicios</p>
                          </div>
                        )}
                        <div className="flex-1 bg-white/10 rounded-2xl p-3 text-center">
                          <p className="text-white font-black text-lg leading-none">{stat?.level ?? 1}</p>
                          <p className="text-white/60 text-[9px] font-bold uppercase tracking-widest mt-0.5">Nivel</p>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* ── XP Breakdown por hábito ── */}
                {calcXpBySource(fsHabitos, attrStat).length > 0 && (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Top fuentes de XP</p>
                    <div className="space-y-2">
                      {calcXpBySource(fsHabitos, attrStat).slice(0, 5).map(src => (
                        <div key={src.nombre} className="flex items-center gap-3">
                          <p className="text-xs font-bold flex-1 truncate">{src.nombre}</p>
                          <span className="text-[10px] text-slate-400">×{src.veces}</span>
                          <span className="text-xs font-black text-blue-500">{src.xpTotal} XP</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ── Fuerza: acceso al Gym ── */}
                {attrStat === 'fuerza' && (
                  <button onClick={() => setTab('gym')}
                    className="w-full flex items-center justify-between px-5 py-4 bg-white dark:bg-slate-900 rounded-2xl border-2 border-red-200 dark:border-red-900/40 hover:border-red-400 transition-all group">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-red-600 text-white"><Dumbbell className="w-5 h-5" /></div>
                      <div className="text-left">
                        <p className="font-black text-sm">Rutina de Gym</p>
                        <p className="text-[10px] text-slate-400">Ver entrenamiento y completar ejercicios · +5 XP c/u</p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-red-500 transition-colors" />
                  </button>
                )}

                {/* ── Fuentes de XP ── */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Fuentes de XP</p>
                    <button onClick={() => { setHabitForm({ nombre: '', stat: attrStat, recurrence: 'daily', diasSemana: [] }); setModal('habit'); }}
                      className="text-[10px] font-bold text-blue-500 hover:underline">+ Nueva quest</button>
                  </div>

                  {linked.length === 0 && attrStat !== 'fuerza' && (
                    <div className="py-8 text-center border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-2xl">
                      <p className="text-sm text-slate-400">Sin fuentes de XP para {meta.name}.</p>
                      <button onClick={() => { setHabitForm({ nombre: '', stat: attrStat, recurrence: 'daily', diasSemana: [] }); setModal('habit'); }}
                        className="mt-2 text-xs text-blue-500 font-bold hover:underline">+ Agregar quest</button>
                    </div>
                  )}

                  {linked.map(h => {
                    const xpVal = h.xpValue;
                    const isEditing = editingHabitXp === h.id;
                    return (
                      <div key={h.id} className={cn('group flex items-center gap-3 p-4 rounded-2xl border-2 bg-white dark:bg-slate-900 transition-all',
                        h.completed ? 'border-blue-200 dark:border-blue-900/40' : 'border-slate-100 dark:border-slate-800')}>
                        {/* toggle */}
                        <div onClick={() => toggleHabit(h.id)}
                          className={cn('w-9 h-9 rounded-xl border-2 flex items-center justify-center shrink-0 cursor-pointer transition-all',
                            h.completed ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/30' : 'border-slate-200 dark:border-slate-700 hover:border-blue-300')}>
                          {h.completed && <CheckCircle2 className="w-4 h-4" />}
                        </div>
                        {/* nombre */}
                        <p onClick={() => toggleHabit(h.id)}
                          className={cn('flex-1 text-sm font-bold cursor-pointer', h.completed && 'line-through text-slate-400')}>
                          {h.name}
                        </p>
                        {/* XP badge editable */}
                        {isEditing ? (
                          <input
                            type="number" min={1} max={999} defaultValue={xpVal} autoFocus
                            className="w-16 text-center text-xs font-black border-2 border-blue-400 rounded-lg px-1 py-1 focus:outline-none bg-white dark:bg-slate-800"
                            onBlur={e => { updateHabitXp(h.id, parseInt(e.target.value) || xpVal); setEditingHabitXp(null); }}
                            onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setEditingHabitXp(null); }}
                          />
                        ) : (
                          <button onClick={() => setEditingHabitXp(h.id)}
                            className={cn('flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-black border-2 transition-all hover:scale-105',
                              h.completed ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-600'
                                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500')}>
                            +{xpVal} XP
                          </button>
                        )}
                        {/* delete */}
                        <button onClick={() => deleteHabit(h.id)}
                          className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-400 transition-all">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}

                  {/* Gym exercises como fuente fija para fuerza */}
                  {attrStat === 'fuerza' && (
                    <div className="flex items-center gap-3 p-4 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                      <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-900/20 flex items-center justify-center shrink-0">
                        <Dumbbell className="w-4 h-4 text-red-500" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Ejercicios de gym</p>
                        <p className="text-[10px] text-slate-400">Cada ejercicio completado en la rutina</p>
                      </div>
                      <span className="px-2.5 py-1.5 rounded-xl text-xs font-black bg-slate-100 dark:bg-slate-700 border-2 border-slate-200 dark:border-slate-600 text-slate-500">
                        +5 XP
                      </span>
                    </div>
                  )}
                </section>

                {/* ══ INTELIGENCIA: Biblioteca + Facultad ══ */}
                {attrStat === 'inteligencia' && (
                  <div className="space-y-4">
                    {/* Inner tabs */}
                    <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
                      {(['biblioteca', 'facultad'] as const).map(t => (
                        <button key={t} onClick={() => setIntTab(t)}
                          className={cn('flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all',
                            intTab === t ? 'bg-white dark:bg-slate-900 shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700')}>
                          {t === 'biblioteca' ? '📚 Biblioteca' : '🎓 Facultad'}
                        </button>
                      ))}
                    </div>

                    {/* ── BIBLIOTECA ── */}
                    {intTab === 'biblioteca' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Mis libros</p>
                          <button onClick={() => setModal('libro')}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:opacity-90">
                            <Plus className="w-3.5 h-3.5" /> Agregar libro
                          </button>
                        </div>

                        {fsLibros.length === 0 ? (
                          <div className="py-10 text-center border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-2xl">
                            <p className="text-2xl mb-2">📚</p>
                            <p className="text-sm text-slate-400">Sin libros aún.</p>
                            <button onClick={() => setModal('libro')} className="mt-2 text-xs text-blue-500 font-bold hover:underline">+ Agregar el primero</button>
                          </div>
                        ) : fsLibros.map(libro => {
                          const leidos   = libro.capitulos?.filter(c => c.leido).length ?? 0;
                          const total    = libro.capitulos?.length ?? 0;
                          const pct      = total > 0 ? Math.round((leidos / total) * 100) : 0;
                          const expanded = expandedLibro === libro.id;
                          const em       = ESTADO_LIBRO_META[libro.estado ?? 'pendiente'];
                          return (
                            <div key={libro.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                              <div className="flex items-start gap-3 p-4">
                                <button onClick={() => setExpandedLibro(expanded ? null : libro.id)}
                                  className="flex-1 text-left space-y-2 min-w-0">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="font-black text-sm truncate">{libro.titulo}</p>
                                      {libro.autor && <p className="text-[10px] text-slate-400">{libro.autor}</p>}
                                    </div>
                                    <span className={cn('shrink-0 text-[9px] font-black px-2 py-0.5 rounded-full', em.color)}>{em.label}</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                      <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                                    </div>
                                    <span className="text-[10px] font-bold text-slate-400 shrink-0">{leidos}/{total} caps · +{libro.xpPorCapitulo} XP c/u</span>
                                  </div>
                                </button>
                                <div className="flex flex-col gap-1 shrink-0">
                                  <select value={libro.estado ?? 'pendiente'} onChange={e => updateLibroEstado(libro.id, e.target.value as EstadoLibro)}
                                    onClick={e => e.stopPropagation()}
                                    className="text-[10px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1">
                                    <option value="pendiente">Pendiente</option>
                                    <option value="leyendo">Leyendo</option>
                                    <option value="leido">Leído</option>
                                  </select>
                                  <button onClick={() => deleteLibro(libro.id)}
                                    className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-400 transition-all self-end">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                              {expanded && (
                                <div className="px-4 pb-4 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Capítulos</p>
                                  {libro.capitulos?.map(cap => (
                                    <CapituloRow key={cap.id} cap={cap}
                                      onToggle={() => toggleCapitulo(libro.id, cap.id)}
                                      onSave={notas => saveCapituloNotas(libro.id, cap.id, notas)} />
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* ── FACULTAD ── */}
                    {intTab === 'facultad' && (
                      <div className="space-y-3">
                        {!selectedMateria ? (
                          <>
                            <div className="flex items-center justify-between">
                              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Materias</p>
                              <button onClick={() => setModal('materia')}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:opacity-90">
                                <Plus className="w-3.5 h-3.5" /> Nueva materia
                              </button>
                            </div>
                            {fsMaterias.length === 0 ? (
                              <div className="py-10 text-center border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-2xl">
                                <p className="text-2xl mb-2">🎓</p>
                                <p className="text-sm text-slate-400">Sin materias aún.</p>
                                <button onClick={() => setModal('materia')} className="mt-2 text-xs text-blue-500 font-bold hover:underline">+ Agregar materia</button>
                              </div>
                            ) : fsMaterias.map(m => {
                              const tareasHechas = m.tareas?.filter(t => t.completada).length ?? 0;
                              const notaPromedio = m.examenes?.length
                                ? (m.examenes.filter(e => e.nota !== undefined).reduce((s, e) => s + (e.nota! / e.notaMax) * 10, 0) / m.examenes.filter(e => e.nota !== undefined).length).toFixed(1)
                                : null;
                              return (
                                <div key={m.id} className="group flex items-center gap-4 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 cursor-pointer transition-all"
                                  onClick={() => setSelectedMateria(m.id)}>
                                  <div className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center text-white font-black text-sm" style={{ backgroundColor: m.color }}>
                                    {m.nombre.charAt(0).toUpperCase()}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="font-bold text-sm truncate">{m.nombre}</p>
                                    <p className="text-[10px] text-slate-400">
                                      {m.materiales?.length ?? 0} materiales · {tareasHechas}/{m.tareas?.length ?? 0} tareas
                                      {notaPromedio && ` · Prom. ${notaPromedio}`}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-500 transition-colors" />
                                    <button onClick={e => { e.stopPropagation(); deleteMateria(m.id); }}
                                      className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-400 transition-all">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </>
                        ) : (() => {
                          const mat = fsMaterias.find(m => m.id === selectedMateria);
                          if (!mat) return null;
                          return (
                            <div className="space-y-3">
                              {/* Header materia */}
                              <div className="flex items-center gap-3">
                                <button onClick={() => setSelectedMateria(null)}
                                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                  <ChevronRight className="w-5 h-5 rotate-180 text-slate-500" />
                                </button>
                                <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-black" style={{ backgroundColor: mat.color }}>
                                  {mat.nombre.charAt(0).toUpperCase()}
                                </div>
                                <h3 className="font-black text-base flex-1">{mat.nombre}</h3>
                                <button onClick={() => { setTargetMateriaId(mat.id); setModal(matSubTab === 'materiales' ? 'material' : matSubTab === 'tareas' ? 'tareaFac' : 'examen'); }}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:opacity-90">
                                  <Plus className="w-3.5 h-3.5" />
                                  {matSubTab === 'materiales' ? 'Material' : matSubTab === 'tareas' ? 'Tarea' : 'Examen'}
                                </button>
                              </div>
                              {/* Sub-tabs */}
                              <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                                {(['materiales', 'tareas', 'examenes'] as const).map(t => (
                                  <button key={t} onClick={() => setMatSubTab(t)}
                                    className={cn('flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all',
                                      matSubTab === t ? 'bg-white dark:bg-slate-900 shadow-sm text-blue-600' : 'text-slate-500')}>
                                    {t === 'materiales' ? 'Materiales' : t === 'tareas' ? 'Tareas' : 'Exámenes'}
                                  </button>
                                ))}
                              </div>

                              {/* Materiales */}
                              {matSubTab === 'materiales' && (
                                <div className="space-y-2">
                                  {(mat.materiales ?? []).length === 0
                                    ? <p className="text-center text-sm text-slate-400 py-6">Sin materiales. Agregá notas, videos o enlaces.</p>
                                    : (mat.materiales ?? []).map(mat2 => (
                                      <div key={mat2.id} className="group flex items-start gap-3 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800">
                                        <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">{MATERIAL_ICON[mat2.tipo]}</div>
                                        <div className="flex-1 min-w-0">
                                          <p className="font-bold text-sm">{mat2.titulo}</p>
                                          {mat2.contenido && <p className="text-xs text-slate-500 mt-1 whitespace-pre-line">{mat2.contenido}</p>}
                                          {mat2.url && (
                                            <a href={mat2.url} target="_blank" rel="noopener noreferrer"
                                              className="text-xs text-blue-500 hover:underline mt-1 block truncate">{mat2.url}</a>
                                          )}
                                        </div>
                                        <button onClick={() => deleteMaterial(mat.id, mat2.id)}
                                          className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-400 transition-all shrink-0">
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ))
                                  }
                                </div>
                              )}

                              {/* Tareas */}
                              {matSubTab === 'tareas' && (
                                <div className="space-y-2">
                                  {(mat.tareas ?? []).length === 0
                                    ? <p className="text-center text-sm text-slate-400 py-6">Sin tareas. Agregá entregas o trabajos.</p>
                                    : (mat.tareas ?? []).map(t => (
                                      <div key={t.id} className={cn('group flex items-center gap-3 p-4 rounded-2xl border-2 transition-all',
                                        t.completada ? 'border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-900/10'
                                                     : 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900')}>
                                        <div onClick={() => toggleTareaFac(mat.id, t.id)}
                                          className={cn('w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 cursor-pointer transition-all',
                                            t.completada ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600 hover:border-emerald-400')}>
                                          {t.completada && <CheckCircle2 className="w-4 h-4" />}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <p className={cn('font-bold text-sm', t.completada && 'line-through text-slate-400')}>{t.titulo}</p>
                                          {t.fecha && <p className="text-[10px] text-slate-400">Entrega: {t.fecha}</p>}
                                        </div>
                                        <button onClick={() => deleteTareaFac(mat.id, t.id)}
                                          className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-400 transition-all shrink-0">
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ))
                                  }
                                </div>
                              )}

                              {/* Exámenes */}
                              {matSubTab === 'examenes' && (
                                <div className="space-y-2">
                                  {(mat.examenes ?? []).length === 0
                                    ? <p className="text-center text-sm text-slate-400 py-6">Sin exámenes. Registrá notas y fechas.</p>
                                    : (mat.examenes ?? []).map(ex => {
                                      const pct = ex.nota !== undefined ? ex.nota / ex.notaMax : null;
                                      const color = pct === null ? 'text-slate-400' : pct >= 0.7 ? 'text-emerald-600' : pct >= 0.5 ? 'text-yellow-600' : 'text-red-500';
                                      return (
                                        <div key={ex.id} className="group flex items-center gap-3 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800">
                                          <div className="flex-1 min-w-0">
                                            <p className="font-bold text-sm">{ex.titulo}</p>
                                            {ex.fecha && <p className="text-[10px] text-slate-400">{ex.fecha}</p>}
                                          </div>
                                          {ex.nota !== undefined
                                            ? <span className={cn('font-black text-lg', color)}>{ex.nota}<span className="text-xs text-slate-400 font-bold">/{ex.notaMax}</span></span>
                                            : <span className="text-xs text-slate-400 italic">Sin nota</span>
                                          }
                                          <button onClick={() => deleteExamen(mat.id, ex.id)}
                                            className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-400 transition-all shrink-0">
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      );
                                    })
                                  }
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                )}

              </motion.div>
            );
          })()}

          {/* ══ QUESTS ══ */}
          {tab === 'habits' && (
            <motion.div key="habits" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h3 className="text-2xl font-black tracking-tight uppercase flex items-center gap-3"><Zap className="w-7 h-7 text-blue-600" /> DAILY QUESTS</h3>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-slate-500">{done}/{habits.length}</span>
                  <button onClick={() => setModal('habit')}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:opacity-90 transition-all shadow-md shadow-blue-500/20">
                    <Plus className="w-4 h-4" /> Nueva Quest
                  </button>
                </div>
              </div>

              {/* Filtro por stat */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                <button onClick={() => setFilterHabitStat('all')}
                  className={cn('px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all', filterHabitStat === 'all' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500')}>
                  Todas
                </button>
                {FS_KEYS.map(k => (
                  <button key={k} onClick={() => setFilterHabitStat(k)}
                    className={cn('flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black whitespace-nowrap transition-all',
                      filterHabitStat === k ? `${STAT_META[k].color} text-white` : 'bg-slate-100 dark:bg-slate-800 text-slate-500')}>
                    {STAT_META[k].icon} {STAT_META[k].shortName}
                  </button>
                ))}
              </div>

              {habits.length === 0
                ? <div className="py-16 text-center border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-3xl">
                    <Zap className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                    <p className="font-bold text-slate-400">Sin quests aún.</p>
                    <button onClick={() => setModal('habit')} className="mt-3 text-sm text-blue-500 font-bold hover:underline">+ Agregar primera quest</button>
                  </div>
                : <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {habits.filter(h => filterHabitStat === 'all' || h.stat === filterHabitStat).length === 0 && (
                        <div className="md:col-span-2 py-14 text-center border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-3xl">
                          <div className={cn('w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3 text-white',
                            filterHabitStat !== 'all' ? STAT_META[filterHabitStat as FSStatKey].color : 'bg-slate-100 dark:bg-slate-800')}>
                            {filterHabitStat !== 'all' ? STAT_META[filterHabitStat as FSStatKey].icon : <Zap className="w-5 h-5 text-slate-400" />}
                          </div>
                          <p className="font-bold text-slate-400 mb-1">
                            Sin quests de {filterHabitStat !== 'all' ? STAT_META[filterHabitStat as FSStatKey].name : 'este atributo'}.
                          </p>
                          <p className="text-xs text-slate-400 mb-3">Creá una quest vinculada a este atributo para ganar XP.</p>
                          <button
                            onClick={() => {
                              setHabitForm({ nombre: '', stat: filterHabitStat !== 'all' ? filterHabitStat as FSStatKey : 'fuerza', recurrence: 'daily', diasSemana: [] });
                              setModal('habit');
                            }}
                            className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:opacity-90 transition-all shadow-md shadow-blue-500/20">
                            + Nueva quest de {filterHabitStat !== 'all' ? STAT_META[filterHabitStat as FSStatKey].shortName : 'atributo'}
                          </button>
                        </div>
                      )}
                      {habits.filter(h => filterHabitStat === 'all' || h.stat === filterHabitStat).map(h => {
                        const fh = fsHabitos.find(x => x.id === h.id);
                        const streak = fh ? calcStreak(fh.completedDates ?? [], fh.recurrence ?? 'daily') : 0;
                        const mult = streakMultiplier(streak);
                        return (
                          <motion.div key={h.id} layout whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                            className={cn('group relative flex items-center gap-4 p-5 rounded-2xl border-2 transition-all',
                              !h.activeToday
                                ? 'border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 opacity-50 cursor-not-allowed'
                                : h.completed
                                  ? 'border-blue-200 dark:border-blue-900/40 bg-blue-50/50 dark:bg-blue-900/10 cursor-pointer'
                                  : 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-200 cursor-pointer')}
                            onClick={() => h.activeToday && toggleHabit(h.id)}>
                            <div className={cn('w-12 h-12 rounded-2xl flex items-center justify-center shrink-0', h.completed ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-400')}>
                              <div className="scale-150">{h.icon}</div>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className={cn('font-black text-sm', h.completed && 'line-through text-slate-400')}>{h.name}</p>
                                {streak > 0 && (
                                  <span className={cn('flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-full',
                                    streak >= 30 ? 'bg-red-600 text-white' : streak >= 7 ? 'bg-orange-500 text-white' : 'bg-orange-400 text-white')}>
                                    <Flame className="w-3 h-3" /> {streak}
                                  </span>
                                )}
                                {mult > 1 && !h.completed && (
                                  <span className="text-[10px] font-black text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded-full">×{mult}</span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <span className="text-[10px] font-bold text-blue-500 uppercase tracking-widest">{h.attribute}</span>
                                <span className="text-[10px] text-slate-400">·</span>
                                <span className="text-[10px] text-slate-400 font-medium">{habitRecurrenceLabel(h.recurrence, h.diasSemana, DIAS_CORTO)}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button onClick={e => { e.stopPropagation(); openEditHabit(h.id); }}
                                className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 transition-all">
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button onClick={e => { e.stopPropagation(); deleteHabit(h.id); }}
                                className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-400 transition-all">
                                <Trash2 className="w-4 h-4" />
                              </button>
                              <div className={cn('w-8 h-8 rounded-xl border-2 flex items-center justify-center', h.completed ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 dark:border-slate-700')}>
                                {h.completed && <CheckCircle2 className="w-5 h-5" />}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>

                    {/* Progreso + Analytics */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800">
                        <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4">Progreso de hoy</h4>
                        <ProgressBar value={done} max={Math.max(habitsToday.length, 1)} color="bg-blue-600" className="h-3" />
                        <p className="text-sm font-bold text-slate-500 mt-3">{done} de {habitsToday.length} completadas hoy</p>
                      </div>
                      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">XP ganado</h4>
                          <div className="flex gap-1">
                            {([7, 30, 90] as const).map(d => (
                              <button key={d} onClick={() => setAnalyticsRange(d)}
                                className={cn('px-2 py-1 rounded-lg text-[10px] font-black transition-all', analyticsRange === d ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800')}>
                                {d}d
                              </button>
                            ))}
                          </div>
                        </div>
                        <ResponsiveContainer width="100%" height={80}>
                          <BarChart data={calcXpPerDay(fsHabitos, analyticsRange)} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                            <Bar dataKey="xp" fill="#4d8eff" radius={[2, 2, 0, 0]} />
                            <Tooltip formatter={(v) => typeof v === 'number' ? [`${v} XP`, ''] : [v, '']} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Heatmap */}
                    <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800">
                      <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4">Historial de completado</h4>
                      <HabitHeatmap data={heatmapData} />
                    </div>
                  </>
              }

              {/* Seguimiento del mes: grilla de hábitos, sueño y ánimo */}
              <div className="bg-surface-container-low rounded-3xl p-4 md:p-6">
                <GrillaHabitos habitos={fsHabitos} onToggleHoy={toggleHabit} />
              </div>
              <SeguimientoDiario seguimiento={seguimientoPorFecha} onGuardar={guardarSeguimiento} />
            </motion.div>
          )}

          {/* ══ MISSIONS ══ */}
          {tab === 'missions' && (
            <motion.div key="missions" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-6">
              {/* Header */}
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h3 className="text-2xl font-black tracking-tight uppercase flex items-center gap-3"><Target className="w-7 h-7 text-blue-600" /> MISSION TREE</h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">{misionesOk.size}/{fsMisiones.length} completadas</span>
                  <button onClick={() => openAddMision('')}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:opacity-90 transition-all shadow-md shadow-blue-500/20">
                    <Plus className="w-4 h-4" /> Nueva misión
                  </button>
                </div>
              </div>

              {/* Búsqueda */}
              <div className="flex gap-3 flex-wrap">
                <div className="relative flex-1 min-w-48">
                  <input
                    type="text" value={missionSearch} onChange={e => setMissionSearch(e.target.value)}
                    placeholder="Buscar misión..."
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm pl-9 focus:outline-none focus:border-blue-500 transition-colors"
                  />
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
                </div>
                {missionSearch && (
                  <button onClick={() => setMissionSearch('')} className="px-3 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all">✕ Limpiar</button>
                )}
              </div>

              {/* Resumen por prioridad */}
              {fsMisiones.some(m => m.prioridad) && (
                <div className="flex gap-2 flex-wrap">
                  {(['urgente', 'alta', 'media', 'baja'] as const).map(p => {
                    const count = fsMisiones.filter(m => m.prioridad === p && !misionesOk.has(m.id)).length;
                    if (!count) return null;
                    const meta = PRIORIDAD_META[p];
                    return (
                      <span key={p} className={cn('text-[10px] font-black px-2.5 py-1 rounded-full', meta.bg, meta.color)}>
                        {meta.label} ×{count}
                      </span>
                    );
                  })}
                  {fsMisiones.some(m => (m.costoMonto ?? 0) > 0 && !misionesOk.has(m.id)) && (
                    <span className="flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700">
                      <Wallet className="w-3 h-3" />
                      {fsMisiones.filter(m => (m.costoMonto ?? 0) > 0 && !misionesOk.has(m.id)).length} con costo
                    </span>
                  )}
                </div>
              )}

              {/* Árbol */}
              {fsMisiones.length === 0 ? (
                <div className="py-20 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl">
                  <Target className="w-14 h-14 text-slate-200 dark:text-slate-800 mx-auto mb-4" />
                  <p className="font-bold text-slate-400 mb-2">Sin misiones todavía.</p>
                  <button onClick={() => openAddMision('')} className="text-sm text-blue-500 font-bold hover:underline">+ Crear primera misión</button>
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 md:p-8 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                  <div className="flex justify-center min-w-max pb-8">
                    <MissionNodeComp
                      node={buildTree(filteredMisiones)}
                      onAdd={addMission}
                      onToggle={toggleMission}
                      onEdit={openEditMision}
                      onDelete={deleteMision}
                    />
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* ══ TREASURY ══ */}
          {tab === 'billetera' && (
            <motion.div key="billetera" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-black tracking-tight uppercase flex items-center gap-3"><Wallet className="w-7 h-7 text-emerald-600" /> TREASURY</h3>
                <button onClick={() => { setEditingTxId(null); setTxForm({ descripcion: '', monto: '', tipo: 'gasto', categoria: '', fecha: HOY, moneda: 'ARS' }); setShowTxModal(true); }}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-black hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/20">
                  <Plus className="w-4 h-4" /> Nueva transacción
                </button>
              </div>

              {/* Saldos por moneda */}
              {Object.keys(txStats.porMoneda).length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {Object.entries(txStats.porMoneda).map(([code, vals]) => {
                    const m = MONEDA_META[code] ?? { symbol: code, flag: '💱' };
                    return (
                      <div key={code} className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 shadow-sm">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">{m.flag} Saldo {code}</p>
                        <p className={cn('text-base sm:text-xl font-black tabular-nums', vals.saldo >= 0 ? 'text-emerald-600' : 'text-red-500')}>
                          {m.symbol} {vals.saldo.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Gráfico de evolución */}
              {evolucionData.some(d => d.ingresos > 0 || d.gastos > 0) && (
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">📈 Evolución financiera</h4>
                    <div className="flex items-center gap-2">
                      <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5">
                        {([6, 12] as const).map(n => (
                          <button key={n} onClick={() => setEvolucionMeses(n)}
                            className={cn('px-2.5 py-1 rounded-md text-[10px] font-black transition-all', evolucionMeses === n ? 'bg-white dark:bg-slate-700 shadow-sm' : 'text-slate-400')}>
                            {n}M
                          </button>
                        ))}
                      </div>
                      <select value={evolucionMoneda} onChange={e => setEvolucionMoneda(e.target.value as Moneda)}
                        className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-[10px] font-black focus:outline-none focus:border-emerald-500 transition-colors">
                        {Object.entries(MONEDA_META).map(([code, m]) => <option key={code} value={code}>{m.flag} {code}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-[10px] font-black">
                    <span className="flex items-center gap-1"><span className="w-3 h-1 rounded-full bg-emerald-500 inline-block" /> Ingresos</span>
                    <span className="flex items-center gap-1"><span className="w-3 h-1 rounded-full bg-red-400 inline-block" /> Gastos</span>
                  </div>
                  <ResponsiveContainer width="100%" height={150}>
                    <LineChart data={evolucionData} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                      <XAxis dataKey="mes" tick={{ fontSize: 10, fontWeight: 700, fill: '#8c909f' }} axisLine={false} tickLine={false} />
                      <YAxis hide />
                      <Tooltip
                        formatter={(v, name) => [typeof v === 'number' ? `${MONEDA_META[evolucionMoneda]?.symbol ?? '$'} ${v.toLocaleString('es-AR', { minimumFractionDigits: 2 })}` : v, name === 'ingresos' ? 'Ingresos' : 'Gastos']}
                        contentStyle={{ fontSize: 11, borderRadius: 8 }}
                      />
                      <Line type="monotone" dataKey="ingresos" stroke="#4edea3" strokeWidth={2} dot={{ r: 3, fill: '#4edea3' }} activeDot={{ r: 5 }} />
                      <Line type="monotone" dataKey="gastos"   stroke="#ffb4ab" strokeWidth={2} dot={{ r: 3, fill: '#ffb4ab' }} activeDot={{ r: 5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Tracker de sueldo */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">💰 Sueldo del mes</h4>
                  <button
                    onClick={() => {
                      const existing = fsSueldosMeta.find(m => m.mes === txMesFilter);
                      setSueldoForm({ montoEsperado: existing ? String(existing.montoEsperado) : '', moneda: existing?.moneda ?? 'ARS' });
                      setShowSueldoModal(true);
                    }}
                    className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-emerald-600 transition-colors flex items-center gap-1"
                  >
                    <Pencil className="w-3 h-3" /> Configurar
                  </button>
                </div>
                {sueldoProgress.length === 0
                  ? <p className="text-sm text-slate-400 text-center py-2">No hay sueldo configurado para este mes. Hacé clic en "Configurar" para empezar.</p>
                  : sueldoProgress.map(sp => {
                      const mon = MONEDA_META[sp.moneda] ?? MONEDA_META['ARS'];
                      return (
                        <div key={sp.id} className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-bold">{mon.flag} {sp.moneda} — Cobrado: <span className="text-emerald-600 font-black">{mon.symbol} {sp.cobrado.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span></span>
                            <span className="text-slate-400 text-xs font-bold">de {mon.symbol} {sp.montoEsperado.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</span>
                          </div>
                          <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${sp.pct}%` }}
                              transition={{ duration: 0.6, ease: 'easeOut' }}
                              className={cn('h-full rounded-full', sp.pct >= 100 ? 'bg-emerald-500' : 'bg-blue-500')}
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className={cn('text-xs font-black', sp.pct >= 100 ? 'text-emerald-600' : 'text-slate-400')}>
                              {sp.pct >= 100 ? '✅ Sueldo completo' : `Te faltan: ${mon.symbol} ${sp.falta.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`}
                            </span>
                            <button
                              onClick={() => {
                                setEditingTxId(null);
                                setTxForm({ descripcion: 'Parte de sueldo', monto: '', tipo: 'ingreso', categoria: '💰 Sueldo', fecha: HOY, moneda: sp.moneda });
                                setShowTxModal(true);
                              }}
                              className="text-[10px] font-black uppercase tracking-widest px-3 py-1 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
                            >
                              + Cobrar parte
                            </button>
                          </div>
                        </div>
                      );
                    })
                }
              </div>

              {/* Filtro de mes + resumen */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">Resumen del mes</h4>
                  <input type="month" value={txMesFilter} onChange={e => setTxMesFilter(e.target.value)}
                    className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-bold focus:outline-none focus:border-emerald-500 transition-colors" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl">
                    <TrendingUp className="w-5 h-5 text-emerald-500 shrink-0" />
                    <div>
                      <p className="text-[10px] font-black text-emerald-600 uppercase">Ingresos</p>
                      <p className="font-black text-emerald-700 dark:text-emerald-400 text-sm">+${txStats.ingresosMes.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-xl">
                    <TrendingDown className="w-5 h-5 text-red-500 shrink-0" />
                    <div>
                      <p className="text-[10px] font-black text-red-600 uppercase">Gastos</p>
                      <p className="font-black text-red-600 dark:text-red-400 text-sm">-${txStats.gastosMes.toLocaleString('es-AR', { minimumFractionDigits: 2 })}</p>
                    </div>
                  </div>
                </div>

                {/* Gráfico por categoría */}
                {txStats.porCategoria.length > 0 && (
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Gastos por categoría</p>
                    <ResponsiveContainer width="100%" height={120}>
                      <BarChart data={txStats.porCategoria} layout="vertical" margin={{ left: 0, right: 12, top: 0, bottom: 0 }}>
                        <XAxis type="number" hide />
                        <YAxis type="category" dataKey="name" width={70} tick={{ fontSize: 10, fontWeight: 700, fill: '#8c909f' }} />
                        <Tooltip formatter={(v) => typeof v === 'number' ? `$${v.toLocaleString('es-AR', { minimumFractionDigits: 2 })}` : v} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                        <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                          {txStats.porCategoria.map((_, i) => (
                            <Cell key={i} fill={['#4edea3','#f59e0b','#3b82f6','#ef4444','#8b5cf6','#ec4899','#14b8a6','#f97316'][i % 8]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Presupuestos del mes */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">📊 Presupuestos del mes</h4>
                  <button
                    onClick={() => { setEditingPresupId(null); setPresupForm({ categoria: '', monto: '', moneda: 'ARS' }); setShowPresupModal(true); }}
                    className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-emerald-600 transition-colors flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Agregar
                  </button>
                </div>
                {presupuestoProgress.length === 0
                  ? <div className="text-center py-2 space-y-2.5">
                      <p className="text-sm text-slate-400">Sin presupuestos para este mes. Tocá "+ Agregar" para configurar límites por categoría.</p>
                      {presupuestosMesPrevio.length > 0 && (
                        <button onClick={copiarPresupuestosDelMesAnterior} disabled={copiandoPresup}
                          className="text-[10px] font-black uppercase tracking-widest px-3 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition-colors">
                          {copiandoPresup ? 'Copiando...' : `📋 Copiar los ${presupuestosMesPrevio.length} del mes anterior`}
                        </button>
                      )}
                    </div>
                  : <div className="space-y-3">
                      {presupuestoProgress.map(pp => {
                        const mon   = MONEDA_META[pp.moneda] ?? MONEDA_META['ARS'];
                        const color = pp.pct > 100 ? 'bg-red-500' : pp.pct > 80 ? 'bg-yellow-400' : 'bg-emerald-500';
                        const textColor = pp.pct > 100 ? 'text-red-600' : pp.pct > 80 ? 'text-yellow-600' : 'text-emerald-600';
                        return (
                          <div key={pp.id} className="group space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold">{pp.categoria}</span>
                              <div className="flex items-center gap-2">
                                <span className={cn('text-[10px] font-black', textColor)}>
                                  {mon.symbol} {pp.gastado.toLocaleString('es-AR', { minimumFractionDigits: 0 })} / {mon.symbol} {pp.monto.toLocaleString('es-AR', { minimumFractionDigits: 0 })}
                                </span>
                                <div className="flex gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all">
                                  <button onClick={() => { setEditingPresupId(pp.id); setPresupForm({ categoria: pp.categoria, monto: String(pp.monto), moneda: pp.moneda }); setShowPresupModal(true); }}
                                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-blue-500 transition-all"><Pencil className="w-3 h-3" /></button>
                                  <button onClick={() => deletePresupuesto(pp.id)}
                                    className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500 transition-all"><Trash2 className="w-3 h-3" /></button>
                                </div>
                              </div>
                            </div>
                            <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${Math.min(100, pp.pct)}%` }}
                                transition={{ duration: 0.5, ease: 'easeOut' }}
                                className={cn('h-full rounded-full', color)}
                              />
                            </div>
                            {pp.pct > 100 && <p className="text-[10px] font-black text-red-500">⚠️ Superaste el presupuesto por {mon.symbol} {Math.abs(pp.sobra).toLocaleString('es-AR', { minimumFractionDigits: 0 })}</p>}
                          </div>
                        );
                      })}
                    </div>
                }
              </div>

              {/* Metas de ahorro */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">🏦 Metas de ahorro</h4>
                  <button
                    onClick={() => { setEditingMetaId(null); setMetaForm({ nombre: '', icono: '🎯', montoObjetivo: '', moneda: 'ARS', fechaLimite: '' }); setShowMetaModal(true); }}
                    className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-emerald-600 transition-colors flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Nueva meta
                  </button>
                </div>
                {fsMetas.length === 0
                  ? <p className="text-sm text-slate-400 text-center py-2">Sin metas de ahorro. Hacé clic en "+ Nueva meta" para empezar.</p>
                  : <div className="space-y-4">
                      {fsMetas.map(meta => {
                        const mon  = MONEDA_META[meta.moneda] ?? MONEDA_META['ARS'];
                        const pct  = meta.montoObjetivo > 0 ? Math.min(100, (meta.montoActual / meta.montoObjetivo) * 100) : 0;
                        const done = meta.montoActual >= meta.montoObjetivo;
                        return (
                          <div key={meta.id} className="group space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-lg">{meta.icono ?? '🎯'}</span>
                                <div>
                                  <p className="text-sm font-bold leading-tight">{meta.nombre}</p>
                                  {meta.fechaLimite && <p className="text-[10px] text-slate-400 font-medium">Vence: {new Date(meta.fechaLimite + 'T00:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' })}</p>}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {!done && (
                                  <button onClick={() => { setAportarMetaId(meta.id); setAportarMonto(''); setShowAportarModal(true); }}
                                    className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors">
                                    + Aportar
                                  </button>
                                )}
                                <div className="flex gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all">
                                  <button onClick={() => { setEditingMetaId(meta.id); setMetaForm({ nombre: meta.nombre, icono: meta.icono ?? '🎯', montoObjetivo: String(meta.montoObjetivo), moneda: meta.moneda, fechaLimite: meta.fechaLimite ?? '' }); setShowMetaModal(true); }}
                                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-blue-500 transition-all"><Pencil className="w-3 h-3" /></button>
                                  <button onClick={() => deleteMetaAhorro(meta.id)}
                                    className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500 transition-all"><Trash2 className="w-3 h-3" /></button>
                                </div>
                              </div>
                            </div>
                            <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${pct}%` }}
                                transition={{ duration: 0.6, ease: 'easeOut' }}
                                className={cn('h-full rounded-full', done ? 'bg-emerald-500' : 'bg-blue-500')}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10px] font-bold">
                              <span className={done ? 'text-emerald-600 font-black' : 'text-slate-400'}>
                                {done ? '✅ Meta cumplida' : `${mon.symbol} ${meta.montoActual.toLocaleString('es-AR', { minimumFractionDigits: 0 })} ahorrados`}
                              </span>
                              <span className="text-slate-400">{mon.symbol} {meta.montoObjetivo.toLocaleString('es-AR', { minimumFractionDigits: 0 })} objetivo · {Math.round(pct)}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                }
              </div>

              {/* Lista de transacciones */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">Todas las transacciones</h4>
                </div>
                {txStats.ordenadas.length === 0
                  ? <div className="py-16 text-center">
                      <Wallet className="w-12 h-12 text-slate-200 dark:text-slate-800 mx-auto mb-4" />
                      <p className="font-bold text-slate-400">Sin transacciones aún.</p>
                      <p className="text-sm text-slate-400 mt-1">Registrá tu primer movimiento.</p>
                    </div>
                  : <div className="divide-y divide-slate-50 dark:divide-slate-800/50">
                      {txStats.ordenadas.map(t => {
                        const mon = MONEDA_META[t.moneda ?? 'ARS'] ?? MONEDA_META['ARS'];
                        const montoTxt = `${t.tipo === 'ingreso' ? '+' : '-'}${mon.symbol} ${t.monto.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`;
                        const montoColor = t.tipo === 'ingreso' ? 'text-emerald-600' : 'text-red-500';
                        return (
                          <div key={t.id} className="flex items-center gap-3 px-4 md:px-6 py-3 md:py-4 hover:bg-slate-50 dark:hover:bg-slate-800/30 group transition-colors">
                            <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0', t.tipo === 'ingreso' ? 'bg-emerald-500' : 'bg-red-500')}>
                              {t.tipo === 'ingreso' ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-bold text-sm truncate">{t.descripcion}</p>
                              <p className="text-[10px] text-slate-400 font-medium mt-0.5">{t.categoria} · {t.fecha} · <span className="font-black">{mon.flag} {t.moneda ?? 'ARS'}</span></p>
                              {/* En celular el monto va abajo para que la descripción no quede cortada */}
                              <p className={cn('md:hidden font-black text-sm mt-1 tabular-nums', montoColor)}>{montoTxt}</p>
                            </div>
                            <p className={cn('hidden md:block font-black text-sm shrink-0 tabular-nums', montoColor)}>{montoTxt}</p>
                            <div className="flex gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all">
                              <button onClick={() => openEditTx(t)}
                                className="p-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 text-slate-300 hover:text-blue-500 transition-all">
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => deleteTransaccion(t.id)}
                                className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-300 hover:text-red-500 transition-all">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                }
              </div>
            </motion.div>
          )}

          {/* ══ DIARIO ══ */}
          {tab === 'diario' && (
            <motion.div key="diario" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {/* -mb compensa el pb-24 del main para que el papel llegue hasta abajo */}
              <div className="-mx-4 -mt-4 -mb-24 md:-mx-8 md:-mt-8 md:-mb-8">
                <DiarioEdicion
                  edicion={edicionMostrada}
                  fsEventos={fsEventos}
                  fsEntradas={fsDiario}
                  fsGrupos={fsGrupos}
                  fsPersonas={fsPersonas}
                  fsInbox={fsInbox}
                  diarioPrefs={fsDiarioPrefs}
                  visitadas={edicionMostrada && diarioVisitadas.fecha === edicionMostrada.fecha ? diarioVisitadas.paginas : []}
                  onVisitar={visitarPaginaDiario}
                  onReact={reactArticulo}
                  onGuardar={toggleGuardado}
                  onPrefsDeportes={guardarPrefsDeportes}
                  onTerminar={terminarEdicion}
                  onAgendar={agendarDesdeInbox}
                />
              </div>
            </motion.div>
          )}

          {/* ══ SEGUNDO CEREBRO ══ */}
          {tab === 'cerebro' && (
            <motion.div key="cerebro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <SegundoCerebro
                entradas={fsDiario}
                onSave={saveEntradaDiario}
                onDelete={deleteEntradaDiario}
                personas={fsPersonas}
                grupos={fsGrupos}
                onSavePersona={savePersona}
                onDeletePersona={deletePersona}
                onSaveGrupo={saveGrupo}
                onDeleteGrupo={deleteGrupo}
                onSetMiembros={setMiembrosGrupo}
                onPatchPersona={(id, campos) => patchCerebro('personas', id, campos)}
                onPatchGrupo={(id, campos) => patchCerebro('grupos', id, campos)}
                onRenombrarTag={renombrarTag}
                relaciones={fsRelaciones}
                onGuardarRelaciones={guardarRelaciones}
                inbox={fsInbox}
                onCapturarInbox={capturarInbox}
                onProcesarInbox={procesarInbox}
                onBorrarInbox={borrarInbox}
              />
            </motion.div>
          )}

          {/* ══ SETTINGS ══ */}
          {tab === 'settings' && (
            <motion.div key="settings" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-8">
              <h3 className="text-2xl font-black tracking-tight uppercase flex items-center gap-3"><Settings className="w-7 h-7 text-blue-600" /> SETTINGS</h3>

              {/* Stats de cuenta */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'XP Total', value: accountStats.totalXP.toLocaleString(), icon: '⭐' },
                  { label: 'Hábitos este mes', value: accountStats.habitosMes, icon: '✅' },
                  { label: 'Misiones completadas', value: accountStats.misionesCompletadas, icon: '🎯' },
                  { label: 'Libros terminados', value: accountStats.librosTerminados, icon: '📚' },
                ].map(s => (
                  <div key={s.label} className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 text-center">
                    <p className="text-2xl mb-1">{s.icon}</p>
                    <p className="text-xl font-black">{s.value}</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{s.label}</p>
                  </div>
                ))}
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 md:p-8 border border-slate-200 dark:border-slate-800 space-y-6 max-w-lg">
                <FotoPerfilEditor foto={fotoPerfil} tieneFotoPropia={!!fsFotoPerfil} iniciales={initials} onGuardar={guardarFotoPerfil} />
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Hero Name</label>
                  <input type="text" defaultValue={user.displayName ?? ''} disabled className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none opacity-60 cursor-not-allowed" />
                  <p className="text-[10px] text-slate-400 mt-1">Nombre sincronizado desde Google</p>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Email</label>
                  <input type="text" defaultValue={user.email ?? ''} disabled className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none opacity-60 cursor-not-allowed" />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Hero Level</label>
                  <input type="text" value={`Level ${heroLevel} · ${totalXp} XP total`} disabled className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none opacity-60 cursor-not-allowed" />
                </div>

                {/* Discord Webhook */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Discord Webhook (notificaciones)</label>
                  <input
                    type="url" value={discordWebhookUrl} onChange={e => setDiscordWebhookUrl(e.target.value)}
                    placeholder="https://discord.com/api/webhooks/..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 transition-colors"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Recibirás notificaciones en Discord al subir de nivel.</p>
                </div>

                {/* Google Calendar */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Google Calendar</label>
                  {gcalToken ? (
                    <div className="flex items-center justify-between p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-900/40 rounded-xl">
                      <div className="flex items-center gap-3">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                        <div>
                          <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">Conectado</p>
                          <p className="text-[10px] text-emerald-600/70">{gcalEvents.length} eventos sincronizados</p>
                        </div>
                      </div>
                      <button onClick={disconnectGCal}
                        className="text-xs font-bold text-red-500 hover:text-red-600 hover:underline transition-colors">
                        Desconectar
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Conectá tu Google Calendar para ver tus eventos en la agenda y el calendario.
                      </p>
                      <button onClick={connectGCal}
                        className="flex items-center gap-3 px-5 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold hover:border-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/10 transition-all shadow-sm">
                        <svg className="w-5 h-5" viewBox="0 0 24 24">
                          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                        </svg>
                        Conectar Google Calendar
                      </button>
                    </div>
                  )}
                </div>

                {/* Exportar datos */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Datos</label>
                  <button onClick={exportarDatos}
                    className="flex items-center gap-2 px-5 py-3 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold hover:bg-blue-50 dark:hover:bg-blue-900/10 hover:border-blue-400 transition-all">
                    <Download className="w-4 h-4" /> Exportar backup JSON
                  </button>
                  <p className="text-[10px] text-slate-400 mt-1.5">Descarga todos tus datos como archivo JSON.</p>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button onClick={pedirCerrarSesion}
                    className="flex items-center gap-2 px-6 py-3 border border-red-200 dark:border-red-900/40 text-red-600 rounded-xl text-xs font-black hover:bg-red-50 dark:hover:bg-red-900/10 transition-all">
                    <LogOut className="w-4 h-4" /> Cerrar sesión
                  </button>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-300 dark:text-slate-700 uppercase tracking-widest">miAppEstudio</span>
                  <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">v{APP_VERSION}</span>
                </div>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* ── Form Modal ── */}
      <AnimatePresence>
        {modal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => { setModal(null); setEditingHabitId(null); setEditingMisionId(null); setTargetEjercicioId(null); setTargetMateriaId(null); setModalError(null); }}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="bg-white dark:bg-slate-900 rounded-3xl p-4 md:p-8 border border-slate-200 dark:border-slate-800 w-full max-w-md shadow-2xl"
              onClick={e => e.stopPropagation()}>

              <div className="flex items-center justify-between mb-6">
                <h3 className="font-black text-lg">
                  {modal === 'mision' ? (editingMisionId ? 'Editar Misión' : '+ Nueva Misión') : modal === 'habit' ? (editingHabitId ? 'Editar Quest' : '+ Nueva Quest') : modal === 'task' ? '+ Nueva Tarea' : modal === 'evento' ? '+ Nuevo Evento' : modal === 'rutina' ? '+ Nueva Rutina' : modal === 'libro' ? '+ Nuevo Libro' : modal === 'materia' ? '+ Nueva Materia' : modal === 'material' ? '+ Nuevo Material' : modal === 'tareaFac' ? '+ Nueva Tarea' : modal === 'examen' ? '+ Nuevo Examen' : targetEjercicioId ? 'Editar Ejercicio' : '+ Nuevo Ejercicio'}
                </h3>
                <button onClick={() => { setModal(null); setEditingHabitId(null); setEditingMisionId(null); setTargetEjercicioId(null); setTargetMateriaId(null); setModalError(null); }} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* ── Misión form ── */}
              {modal === 'mision' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Nombre *</label>
                    <input autoFocus type="text" value={misionForm.titulo}
                      onChange={e => setMisionForm(p => ({ ...p, titulo: e.target.value }))}
                      placeholder="Nombre de la misión"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 transition-colors" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Descripción</label>
                    <div className="relative">
                      <textarea value={misionForm.descripcion}
                        onChange={e => setMisionForm(p => ({ ...p, descripcion: e.target.value }))}
                        placeholder="Descripción o notas..."
                        rows={2}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 pt-3 pb-12 text-sm focus:outline-none focus:border-blue-500 transition-colors resize-none" />
                      <BotonDictado conTexto className="absolute bottom-2 right-2" onTexto={t => setMisionForm(p => ({ ...p, descripcion: unirDictado(p.descripcion, t) }))} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Misión padre</label>
                      <select value={misionForm.parentId}
                        onChange={e => setMisionForm(p => ({ ...p, parentId: e.target.value }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm focus:outline-none focus:border-blue-500 transition-colors">
                        <option value="">— Raíz (árbol nuevo)</option>
                        {/* Sin ella ni sus descendientes: elegir una hija como padre arma un ciclo y el árbol la esconde. */}
                        {padresPosibles.map(m => (
                          <option key={m.id} value={m.id}>{m.titulo}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Prioridad</label>
                      <select value={misionForm.prioridad}
                        onChange={e => setMisionForm(p => ({ ...p, prioridad: e.target.value as MisionPrioridad | '' }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm focus:outline-none focus:border-blue-500 transition-colors">
                        <option value="">Sin prioridad</option>
                        <option value="baja">⚪ Baja</option>
                        <option value="media">🟡 Media</option>
                        <option value="alta">🟠 Alta</option>
                        <option value="urgente">🔴 Urgente</option>
                      </select>
                    </div>
                  </div>

                  {/* Prerequisitos */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                      Prerequisitos (misiones a completar antes)
                    </label>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {/* Sin las que la dejarían bloqueada para siempre (ancestros o misiones que ya dependen de ella). */}
                      {prerequisitosPosibles.map(m => (
                        <label key={m.id} className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={misionForm.prerequisitos.includes(m.id)}
                            onChange={e => setMisionForm(p => ({
                              ...p,
                              prerequisitos: e.target.checked
                                ? [...p.prerequisitos, m.id]
                                : p.prerequisitos.filter(id => id !== m.id),
                            }))}
                            className="rounded"
                          />
                          <span className="text-xs font-medium truncate">{m.titulo}</span>
                          {misionesOk.has(m.id) && <span className="text-[9px] text-emerald-500 font-bold ml-auto shrink-0">✓</span>}
                        </label>
                      ))}
                      {fsMisiones.length === 0 && <p className="text-xs text-slate-400 px-3">Sin misiones disponibles</p>}
                    </div>
                  </div>

                  {/* Costo vinculado a Treasury */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                      Costo (vincula con Treasury)
                    </label>
                    <div className="flex gap-2">
                      <select value={misionForm.costoMoneda}
                        onChange={e => setMisionForm(p => ({ ...p, costoMoneda: e.target.value as Moneda }))}
                        className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm focus:outline-none focus:border-blue-500 transition-colors">
                        {Object.entries(MONEDA_META).map(([code, m]) => (
                          <option key={code} value={code}>{m.flag} {code}</option>
                        ))}
                      </select>
                      <input type="number" min={0} value={misionForm.costoMonto}
                        onChange={e => setMisionForm(p => ({ ...p, costoMonto: e.target.value }))}
                        placeholder="0"
                        className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 transition-colors" />
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">Al completar la misión podrás registrar el gasto automáticamente.</p>
                  </div>

                  {modalError && <p className="text-xs text-red-500 font-bold">{modalError}</p>}
                  <button onClick={saveMision}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl text-sm font-black hover:opacity-90 transition-all shadow-lg shadow-blue-500/20">
                    {editingMisionId ? 'Guardar cambios' : 'Crear misión'}
                  </button>
                </div>
              )}

              {/* ── Habit form ── */}
              {modal === 'habit' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Nombre</label>
                    <input autoFocus type="text" value={habitForm.nombre}
                      onChange={e => setHabitForm(p => ({ ...p, nombre: e.target.value }))}
                      onKeyDown={e => e.key === 'Enter' && saveHabit()}
                      placeholder="Ej: Leer 30 min"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Frecuencia</label>
                    <div className="grid grid-cols-2 gap-2">
                      {([['daily', 'Diaria'], ['weekdays', 'Lun — Vie'], ['once_week', '1× semana'], ['weekly', 'Días fijos']] as [HabitRecurrence, string][]).map(([val, label]) => (
                        <button key={val} onClick={() => setHabitForm(p => ({ ...p, recurrence: val }))}
                          className={cn('py-2.5 rounded-xl border-2 text-xs font-bold transition-all',
                            habitForm.recurrence === val ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-600' : 'border-slate-200 dark:border-slate-700 hover:border-blue-200 text-slate-500')}>
                          {label}
                        </button>
                      ))}
                    </div>
                    {habitForm.recurrence === 'weekly' && (
                      <div className="mt-3">
                        <p className="text-[10px] text-slate-400 mb-2">Elegí los días</p>
                        <div className="flex gap-2 flex-wrap">
                          {DIAS_LETRA.map((d, i) => (
                            <button key={i} onClick={() => {
                              const cur = habitForm.diasSemana;
                              const next = cur.includes(i) ? cur.filter(x => x !== i) : [...cur, i];
                              setHabitForm(p => ({ ...p, diasSemana: next }));
                            }}
                              className={cn('w-9 h-9 rounded-full text-xs font-black transition-all',
                                habitForm.diasSemana.includes(i) ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-blue-100')}>
                              {d}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Stat</label>
                    <div className="grid grid-cols-3 gap-2">
                      {FS_KEYS.map(k => (
                        <button key={k} onClick={() => setHabitForm(p => ({ ...p, stat: k }))}
                          className={cn('flex items-center gap-2 p-3 rounded-xl border-2 transition-all text-xs font-bold',
                            habitForm.stat === k ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-600' : 'border-slate-200 dark:border-slate-700 hover:border-blue-200 text-slate-500')}>
                          <span>{STAT_META[k].icon}</span>
                          <span>{STAT_META[k].shortName}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <button onClick={saveHabit} disabled={!habitForm.nombre.trim() || (habitForm.recurrence === 'weekly' && habitForm.diasSemana.length === 0)}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:opacity-90 disabled:opacity-40 transition-all">
                    {editingHabitId ? 'Guardar cambios' : 'Agregar Quest'}
                  </button>
                </div>
              )}

              {/* ── Task form ── */}
              {modal === 'task' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Título</label>
                    <input autoFocus type="text" value={taskForm.titulo}
                      onChange={e => setTaskForm(p => ({ ...p, titulo: e.target.value }))}
                      placeholder="Ej: Estudiar matemáticas"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Hora (opcional)</label>
                      <input type="time" value={taskForm.hora}
                        onChange={e => setTaskForm(p => ({ ...p, hora: e.target.value }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Color</label>
                      <div className="flex gap-2 pt-2">
                        {['#3b82f6', '#ef4444', '#22c55e', '#f97316', '#a855f7', '#eab308'].map(c => (
                          <button key={c} onClick={() => setTaskForm(p => ({ ...p, color: c }))}
                            style={{ backgroundColor: c }}
                            className={cn('w-6 h-6 rounded-full transition-all hover:scale-110', taskForm.color === c ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : '')} />
                        ))}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Recurrencia</label>
                    <div className="flex gap-2">
                      {(['once', 'daily', 'weekly'] as const).map(r => (
                        <button key={r} onClick={() => setTaskForm(p => ({ ...p, recurrence: r }))}
                          className={cn('flex-1 py-2 rounded-xl text-xs font-bold border-2 transition-all',
                            taskForm.recurrence === r ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-600' : 'border-slate-200 dark:border-slate-700 hover:border-blue-200')}>
                          {r === 'once' ? 'Una vez' : r === 'daily' ? 'Diaria' : 'Semanal'}
                        </button>
                      ))}
                    </div>
                  </div>
                  {taskForm.recurrence === 'once' && (
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Fecha</label>
                      <input type="date" value={taskForm.date}
                        onChange={e => setTaskForm(p => ({ ...p, date: e.target.value }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                    </div>
                  )}
                  {taskForm.recurrence === 'weekly' && (
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Día</label>
                      <div className="grid grid-cols-7 gap-1">
                        {['D', 'L', 'M', 'X', 'J', 'V', 'S'].map((d, i) => (
                          <button key={i} onClick={() => setTaskForm(p => ({ ...p, weekday: i }))}
                            className={cn('py-2 rounded-lg text-xs font-bold border-2 transition-all',
                              taskForm.weekday === i ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-600' : 'border-slate-200 dark:border-slate-700 hover:border-blue-200')}>
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Detalle (opcional)</label>
                    <div className="relative">
                      <textarea value={taskForm.detalle} rows={3}
                        onChange={e => setTaskForm(p => ({ ...p, detalle: e.target.value }))}
                        placeholder="¿Qué es esta tarea? Contexto, pasos, notas…"
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 pt-3 pb-12 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none" />
                      <BotonDictado conTexto className="absolute bottom-2 right-2" onTexto={t => setTaskForm(p => ({ ...p, detalle: unirDictado(p.detalle, t) }))} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Origen (opcional)</label>
                    <input type="text" value={taskForm.origen}
                      onChange={e => setTaskForm(p => ({ ...p, origen: e.target.value }))}
                      placeholder="Ej: WhatsApp con Agustín"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <button onClick={addTask} disabled={!taskForm.titulo.trim()}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:opacity-90 disabled:opacity-40 transition-all">
                    Agregar Tarea
                  </button>
                </div>
              )}

              {/* ── Rutina form ── */}
              {modal === 'rutina' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Nombre</label>
                    <input autoFocus type="text" value={rutinaForm.nombre}
                      onChange={e => setRutinaForm(p => ({ ...p, nombre: e.target.value }))}
                      placeholder="Ej: Push Day, Piernas, Full Body"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Días de la semana</label>
                    <div className="grid grid-cols-7 gap-1">
                      {DIAS_LETRA.map((d, i) => (
                        <button key={i} onClick={() => setRutinaForm(p => ({
                          ...p, diasSemana: p.diasSemana.includes(i) ? p.diasSemana.filter(x => x !== i) : [...p.diasSemana, i]
                        }))} className={cn('py-2.5 rounded-xl text-xs font-black border-2 transition-all',
                          rutinaForm.diasSemana.includes(i) ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-600' : 'border-slate-200 dark:border-slate-700 hover:border-blue-200')}>
                          {d}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">{DIAS_CORTO.filter((_, i) => rutinaForm.diasSemana.includes(i)).join(', ') || 'Ningún día seleccionado'}</p>
                  </div>
                  <button onClick={addRutina} disabled={!rutinaForm.nombre.trim()}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:opacity-90 disabled:opacity-40 transition-all">
                    Crear Rutina
                  </button>
                </div>
              )}

              {/* ── Ejercicio form ── */}
              {modal === 'ejercicio' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Ejercicio</label>
                    <input autoFocus type="text" value={ejercicioForm.nombre}
                      onChange={e => setEjercicioForm(p => ({ ...p, nombre: e.target.value }))}
                      placeholder="Ej: Bench Press, Sentadilla"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Series</label>
                      <input type="number" min={1} max={20} value={ejercicioForm.series}
                        onChange={e => setEjercicioForm(p => ({ ...p, series: parseInt(e.target.value) || 0 }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Reps / Duración</label>
                      <input type="text" value={ejercicioForm.reps}
                        onChange={e => setEjercicioForm(p => ({ ...p, reps: e.target.value }))}
                        placeholder="8-12 / 30seg"
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Notas (opcional)</label>
                    <input type="text" value={ejercicioForm.notas}
                      onChange={e => setEjercicioForm(p => ({ ...p, notas: e.target.value }))}
                      placeholder="Ej: Agarre ancho, pecho bajo"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Video YouTube (opcional)</label>
                    <input type="text" value={ejercicioForm.mediaUrl}
                      onChange={e => setEjercicioForm(p => ({ ...p, mediaUrl: e.target.value }))}
                      placeholder="https://youtube.com/watch?v=..."
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                    {ejercicioForm.mediaUrl && youtubeEmbedUrl(ejercicioForm.mediaUrl) && (
                      <p className="text-[10px] text-emerald-500 font-bold mt-1">✓ Video de YouTube detectado</p>
                    )}
                  </div>
                  <button onClick={targetEjercicioId ? updateEjercicio : addEjercicio} disabled={!ejercicioForm.nombre.trim()}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:opacity-90 disabled:opacity-40 transition-all">
                    {targetEjercicioId ? 'Guardar Cambios' : 'Agregar Ejercicio'}
                  </button>
                </div>
              )}

              {/* ── Libro form ── */}
              {modal === 'libro' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Título</label>
                    <input autoFocus type="text" value={libroForm.titulo} onChange={e => setLibroForm(p => ({ ...p, titulo: e.target.value }))}
                      placeholder="Ej: Atomic Habits" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Autor (opcional)</label>
                    <input type="text" value={libroForm.autor} onChange={e => setLibroForm(p => ({ ...p, autor: e.target.value }))}
                      placeholder="Ej: James Clear" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Estado</label>
                      <select value={libroForm.estado} onChange={e => setLibroForm(p => ({ ...p, estado: e.target.value as EstadoLibro }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm focus:outline-none">
                        <option value="pendiente">Pendiente</option>
                        <option value="leyendo">Leyendo</option>
                        <option value="leido">Leído</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Capítulos</label>
                      <input type="number" min={1} max={200} value={libroForm.totalCapitulos} onChange={e => setLibroForm(p => ({ ...p, totalCapitulos: parseInt(e.target.value) || 1 }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm focus:outline-none" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">XP por cap.</label>
                      <input type="number" min={1} max={100} value={libroForm.xpPorCapitulo} onChange={e => setLibroForm(p => ({ ...p, xpPorCapitulo: parseInt(e.target.value) || 1 }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm focus:outline-none" />
                    </div>
                  </div>
                  <button onClick={addLibro} disabled={!libroForm.titulo.trim()}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:opacity-90 disabled:opacity-40 transition-all">
                    Agregar Libro
                  </button>
                </div>
              )}

              {/* ── Materia form ── */}
              {modal === 'materia' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Nombre</label>
                    <input autoFocus type="text" value={materiaForm.nombre} onChange={e => setMateriaForm(p => ({ ...p, nombre: e.target.value }))}
                      placeholder="Ej: Análisis Matemático" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Color</label>
                    <div className="flex gap-2 flex-wrap">
                      {['#6366f1','#3b82f6','#10b981','#f59e0b','#ef4444','#8b5cf6','#ec4899','#14b8a6'].map(c => (
                        <button key={c} onClick={() => setMateriaForm(p => ({ ...p, color: c }))}
                          className={cn('w-8 h-8 rounded-xl transition-all', materiaForm.color === c && 'ring-2 ring-offset-2 ring-slate-400 scale-110')}
                          style={{ backgroundColor: c }} />
                      ))}
                    </div>
                  </div>
                  <button onClick={addMateria} disabled={!materiaForm.nombre.trim()}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:opacity-90 disabled:opacity-40 transition-all">
                    Crear Materia
                  </button>
                </div>
              )}

              {/* ── Material form ── */}
              {modal === 'material' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Tipo</label>
                    <div className="flex gap-2">
                      {(['nota', 'video', 'enlace'] as TipoMaterial[]).map(t => (
                        <button key={t} onClick={() => setMaterialForm(p => ({ ...p, tipo: t }))}
                          className={cn('flex-1 py-2 rounded-xl text-xs font-bold border-2 capitalize transition-all',
                            materialForm.tipo === t ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-600' : 'border-slate-200 dark:border-slate-700')}>
                          {t === 'nota' ? '📝 Nota' : t === 'video' ? '🎥 Video' : '🔗 Enlace'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Título</label>
                    <input autoFocus type="text" value={materialForm.titulo} onChange={e => setMaterialForm(p => ({ ...p, titulo: e.target.value }))}
                      placeholder="Ej: Resumen unidad 3" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  {materialForm.tipo === 'nota' && (
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Contenido</label>
                      <div className="relative">
                        <textarea value={materialForm.contenido} onChange={e => setMaterialForm(p => ({ ...p, contenido: e.target.value }))}
                          placeholder="Escribí tus notas aquí..." rows={5}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 pt-3 pb-12 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none" />
                        <BotonDictado conTexto className="absolute bottom-2 right-2" onTexto={t => setMaterialForm(p => ({ ...p, contenido: unirDictado(p.contenido, t) }))} />
                      </div>
                    </div>
                  )}
                  {(materialForm.tipo === 'video' || materialForm.tipo === 'enlace') && (
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">URL</label>
                      <input type="text" value={materialForm.url} onChange={e => setMaterialForm(p => ({ ...p, url: e.target.value }))}
                        placeholder="https://..." className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                      {materialForm.tipo === 'video' && materialForm.url && youtubeEmbedUrl(materialForm.url) && (
                        <p className="text-[10px] text-emerald-500 font-bold mt-1">✓ Video de YouTube detectado</p>
                      )}
                    </div>
                  )}
                  <button onClick={addMaterial} disabled={!materialForm.titulo.trim()}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:opacity-90 disabled:opacity-40 transition-all">
                    Agregar Material
                  </button>
                </div>
              )}

              {/* ── Tarea facultad form ── */}
              {modal === 'tareaFac' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Tarea / Entrega</label>
                    <input autoFocus type="text" value={tareaFacForm.titulo} onChange={e => setTareaFacForm(p => ({ ...p, titulo: e.target.value }))}
                      placeholder="Ej: TP1 — Funciones" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Fecha de entrega (opcional)</label>
                    <input type="date" value={tareaFacForm.fecha} onChange={e => setTareaFacForm(p => ({ ...p, fecha: e.target.value }))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <button onClick={addTareaFac} disabled={!tareaFacForm.titulo.trim()}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:opacity-90 disabled:opacity-40 transition-all">
                    Agregar Tarea
                  </button>
                </div>
              )}

              {/* ── Examen form ── */}
              {modal === 'examen' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Examen / Parcial</label>
                    <input autoFocus type="text" value={examenForm.titulo} onChange={e => setExamenForm(p => ({ ...p, titulo: e.target.value }))}
                      placeholder="Ej: 1er Parcial" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Nota obtenida</label>
                      <input type="number" min={0} step={0.1} value={examenForm.nota} onChange={e => setExamenForm(p => ({ ...p, nota: e.target.value }))}
                        placeholder="Ej: 8" className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm focus:outline-none" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Nota máxima</label>
                      <input type="number" min={1} value={examenForm.notaMax} onChange={e => setExamenForm(p => ({ ...p, notaMax: e.target.value }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-3 text-sm focus:outline-none" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Fecha (opcional)</label>
                    <input type="date" value={examenForm.fecha} onChange={e => setExamenForm(p => ({ ...p, fecha: e.target.value }))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  {examenForm.nota && (
                    <p className="text-[10px] text-emerald-500 font-bold">
                      +{Math.round((parseFloat(examenForm.nota) / (parseFloat(examenForm.notaMax) || 10)) * 30)} XP a Inteligencia
                    </p>
                  )}
                  <button onClick={addExamen} disabled={!examenForm.titulo.trim()}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:opacity-90 disabled:opacity-40 transition-all">
                    Guardar Examen
                  </button>
                </div>
              )}

              {/* ── Evento form ── */}
              {modal === 'evento' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Título</label>
                    <input autoFocus type="text" value={eventoForm.titulo}
                      onChange={e => setEventoForm(p => ({ ...p, titulo: e.target.value }))}
                      onKeyDown={e => e.key === 'Enter' && addEvento()}
                      placeholder="Ej: Reunión con equipo"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Hora (opcional)</label>
                      <input type="time" value={eventoForm.hora}
                        onChange={e => setEventoForm(p => ({ ...p, hora: e.target.value }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Fecha</label>
                      <input type="date" value={eventoForm.fecha}
                        onChange={e => setEventoForm(p => ({ ...p, fecha: e.target.value }))}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Detalle (opcional)</label>
                    <div className="relative">
                      <textarea value={eventoForm.detalle} rows={3}
                        onChange={e => setEventoForm(p => ({ ...p, detalle: e.target.value }))}
                        placeholder="¿De qué se trata este evento?"
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 pt-3 pb-12 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none" />
                      <BotonDictado conTexto className="absolute bottom-2 right-2" onTexto={t => setEventoForm(p => ({ ...p, detalle: unirDictado(p.detalle, t) }))} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Origen (opcional)</label>
                    <input type="text" value={eventoForm.origen}
                      onChange={e => setEventoForm(p => ({ ...p, origen: e.target.value }))}
                      placeholder="Ej: Mail de la facu"
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20" />
                  </div>
                  <button onClick={addEvento} disabled={!eventoForm.titulo.trim()}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:opacity-90 disabled:opacity-40 transition-all">
                    Agregar Evento
                  </button>
                </div>
              )}

              {/* Error banner */}
              {modalError && (
                <div className="mt-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs font-bold text-red-600 dark:text-red-400">
                  ⚠️ {modalError}
                </div>
              )}

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cierre del día */}
      <CierreDia
        open={showCierreDia}
        onClose={() => setShowCierreDia(false)}
        tareasCompletadas={cierreDiaMetrics.tareasHoy}
        habitosCompletados={cierreDiaMetrics.habitosHoy}
        xpGanado={cierreDiaMetrics.xpHoy}
        onGuardarReflexion={guardarReflexionCierreDia}
      />
    </div>
  );
}
