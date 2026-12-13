import React from 'react';
import { Dumbbell, Heart, Brain, Zap, Sparkles, Star } from 'lucide-react';
import type { FSStatKey, EstadoLibro, TipoMaterial, Stat, FSRelacion } from '../types';
import { hoyLocal } from './fecha';

export const APP_VERSION = '1.2.0';
// Hoy en Argentina (utils/fecha.ts). HOY queda fijo al cargar: si cambia el día
// con la app abierta, App.tsx recarga la página.
export const HOY = hoyLocal();
export const getToday = () => hoyLocal();
export const PRIORIDAD_META: Record<string, { color: string; bg: string; label: string }> = {
  urgente: { color: 'text-red-100',    bg: 'bg-red-600',    label: '🔴 Urgente' },
  alta:    { color: 'text-orange-100', bg: 'bg-orange-500', label: '🟠 Alta'    },
  media:   { color: 'text-yellow-100', bg: 'bg-yellow-500', label: '🟡 Media'   },
  baja:    { color: 'text-slate-200',  bg: 'bg-slate-500',  label: '⚪ Baja'    },
};

export const CATEGORIAS_GASTO   = ['🍔 Comida', '🚗 Transporte', '🏠 Vivienda', '💊 Salud', '📚 Educación', '🎮 Ocio', '🛒 Compras', '📦 Otro'];
export const CATEGORIAS_INGRESO = ['💰 Sueldo', '💼 Trabajo', '💻 Freelance', '📈 Inversión', '🎁 Regalo', '📦 Otro'];
export const MONEDA_META: Record<string, { symbol: string; label: string; flag: string }> = {
  ARS: { symbol: '$',    label: 'Peso Arg.',  flag: '🇦🇷' },
  USD: { symbol: 'U$S',  label: 'Dólar',      flag: '🇺🇸' },
  EUR: { symbol: '€',    label: 'Euro',        flag: '🇪🇺' },
  BRL: { symbol: 'R$',   label: 'Real',        flag: '🇧🇷' },
  CLP: { symbol: 'CLP$', label: 'Peso Chi.',   flag: '🇨🇱' },
  UYU: { symbol: '$U',   label: 'Peso Uru.',   flag: '🇺🇾' },
};
export const FS_KEYS: FSStatKey[] = ['fuerza', 'salud', 'inteligencia', 'agilidad', 'carisma', 'fe'];
export const DIAS_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const DIAS_LETRA = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

export const STAT_META: Record<FSStatKey, Omit<Stat, 'value' | 'max' | 'level'>> = {
  fuerza:       { name: 'Fuerza',        icon: <Dumbbell className="w-4 h-4" />, color: 'bg-red-500',     shortName: 'STR', description: 'Rendimiento físico y entrenamiento.' },
  salud:        { name: 'Salud',         icon: <Heart    className="w-4 h-4" />, color: 'bg-rose-500',    shortName: 'SAL', description: 'Bienestar físico y hábitos de vida.'  },
  inteligencia: { name: 'Inteligencia',  icon: <Brain    className="w-4 h-4" />, color: 'bg-blue-500',    shortName: 'INT', description: 'Aprendizaje y resolución de problemas.' },
  agilidad:     { name: 'Agilidad',      icon: <Zap      className="w-4 h-4" />, color: 'bg-emerald-500', shortName: 'AGI', description: 'Velocidad, reflejos y precisión.'      },
  carisma:      { name: 'Carisma',       icon: <Sparkles className="w-4 h-4" />, color: 'bg-yellow-500',  shortName: 'CHA', description: 'Comunicación y liderazgo.'            },
  fe:           { name: 'Fe',            icon: <Star     className="w-4 h-4" />, color: 'bg-violet-500',  shortName: 'FE',  description: 'Propósito, espiritualidad y valores.'  },
};

export const ESTADO_LIBRO_META: Record<EstadoLibro, { label: string; color: string }> = {
  pendiente: { label: 'Pendiente', color: 'bg-slate-100 dark:bg-slate-800 text-slate-500' },
  leyendo:   { label: 'Leyendo',   color: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600' },
  leido:     { label: 'Leído',     color: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600' },
};

export const MATERIAL_ICON: Record<TipoMaterial, React.ReactNode> = {
  nota:   <span className="text-xs">📝</span>,
  video:  <span className="text-xs">🎥</span>,
  enlace: <span className="text-xs">🔗</span>,
};

export const CLASS_META: Record<string, { icon: string; color: string; desc: string }> = {
  'Sin clase':         { icon: '❓', color: 'text-slate-400',   desc: 'Tu camino aún no está definido.' },
  'Aventurero':        { icon: '🗡️', color: 'text-slate-500',   desc: 'Equilibrado y versátil.' },
  'Guerrero':          { icon: '⚔️', color: 'text-red-500',     desc: 'Maestro de la fuerza física.' },
  'Mago':              { icon: '🔮', color: 'text-blue-500',    desc: 'Domina el conocimiento y la magia.' },
  'Espadachín Mágico': { icon: '✨', color: 'text-purple-500',  desc: 'Combina fuerza y magia en perfecta armonía.' },
  'Asesino':           { icon: '🗡️', color: 'text-emerald-500', desc: 'Veloz y letal.' },
  'Tanque':            { icon: '🛡️', color: 'text-rose-500',    desc: 'Resistente e irrompible.' },
  'Bardo':             { icon: '🎭', color: 'text-yellow-500',  desc: 'Líder e inspirador de aliados.' },
  'Paladín':           { icon: '⚡', color: 'text-violet-500',  desc: 'Guiado por la fe y el propósito.' },
};

export const RANK_META: Record<string, { color: string; label: string; next: number }> = {
  'E':       { color: 'text-slate-400',   label: 'E-Rank',  next: 10 },
  'D':       { color: 'text-green-500',   label: 'D-Rank',  next: 20 },
  'C':       { color: 'text-blue-500',    label: 'C-Rank',  next: 30 },
  'B':       { color: 'text-purple-500',  label: 'B-Rank',  next: 40 },
  'A':       { color: 'text-orange-500',  label: 'A-Rank',  next: 50 },
  'S':       { color: 'text-yellow-500',  label: 'S-Rank',  next: 60 },
  'SS':      { color: 'text-red-500',     label: 'SS-Rank', next: 70 },
  'Monarch': { color: 'text-violet-400',  label: 'Monarch', next: Infinity },
};

// ─── Segundo Cerebro ──────────────────────────────────────────────────────────

// Carpetas PARA. El id 'projects' se muestra como "Ideas" porque es la sección
// Ideas del Segundo Cerebro — el id no cambia, así que la DB queda intacta.
export const AREA_META = [
  { id: 'all'       as const, label: 'Todas',     icon: '📋', color: 'bg-slate-500'   },
  { id: 'projects'  as const, label: 'Ideas',     icon: '💡', color: 'bg-blue-500'    },
  { id: 'areas'     as const, label: 'Areas',     icon: '🗂️', color: 'bg-purple-500'  },
  { id: 'resources' as const, label: 'Resources', icon: '📚', color: 'bg-emerald-500' },
  { id: 'archive'   as const, label: 'Archive',   icon: '📦', color: 'bg-slate-400'   },
];

export const CEREBRO_SECCIONES = [
  { id: 'hoy'      as const, label: 'Hoy',      icon: '☀️' },
  { id: 'inbox'    as const, label: 'Inbox',    icon: '📥' },
  { id: 'notas'    as const, label: 'Notas',    icon: '📝' },
  { id: 'ideas'    as const, label: 'Ideas',    icon: '💡' },
  { id: 'personas' as const, label: 'Personas', icon: '👤' },
  { id: 'grupos'   as const, label: 'Grupos',   icon: '👥' },
  { id: 'chat'     as const, label: 'Chat',     icon: '💬' },
];

// Sugerencias para el campo `relacion` de una persona. Es texto libre: estas
// son atajos, el usuario puede escribir cualquier cosa.
// Relaciones por defecto: se usan hasta que el usuario guarde su propia lista.
export const RELACION_META: FSRelacion[] = [
  { id: 'familia',  label: 'Familia',  icon: '👨‍👩‍👧', color: 'bg-rose-500'    },
  { id: 'amigo',    label: 'Amigo',    icon: '🤝',      color: 'bg-blue-500'    },
  { id: 'pareja',   label: 'Pareja',   icon: '❤️',      color: 'bg-pink-500'    },
  { id: 'trabajo',  label: 'Trabajo',  icon: '💼',      color: 'bg-slate-600'   },
  { id: 'facultad', label: 'Facultad', icon: '🎓',      color: 'bg-indigo-500'  },
  { id: 'gym',      label: 'Gym',      icon: '🏋️',      color: 'bg-emerald-500' },
  { id: 'conocido', label: 'Conocido', icon: '👋',      color: 'bg-slate-400'   },
];

// Clases literales para que Tailwind las genere; son los colores elegibles para una relación.
export const RELACION_COLORES = [
  'bg-rose-500', 'bg-pink-500', 'bg-orange-500', 'bg-amber-500', 'bg-emerald-500', 'bg-teal-500',
  'bg-blue-500', 'bg-indigo-500', 'bg-violet-500', 'bg-slate-600', 'bg-slate-400',
];

export const TIPO_FECHA_META = [
  { id: 'cumple'      as const, label: 'Cumpleaños',  icon: '🎂' },
  { id: 'aniversario' as const, label: 'Aniversario', icon: '🎉' },
  { id: 'otro'        as const, label: 'Otro',        icon: '📅' },
];
