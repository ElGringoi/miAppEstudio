// Arma la ficha completa de una persona: junta lo que ya está cargado a mano
// (teléfono, cumple, grupos, conexiones…) con lo que escribe el agente en
// `perfil`, y descarta los temas que nunca se guardan. Lógica pura, sin React.

import type {
  CapaPerfil, ConfianzaDato, FSDatoPerfil, FSGrupo, FSPersona, FSRelacion,
  RadarPersonaKey,
} from '../types';
import { diasHasta, proximaOcurrencia } from './helpers';
import { hoyLocal } from './fecha';

export const CAPAS: { id: CapaPerfil; titulo: string; icono: string; vacio: string }[] = [
  { id: 'identidad',    titulo: 'Identidad',        icono: '🪪', vacio: 'Nombre, apodos, teléfono, cumple, ciudad.' },
  { id: 'vida',         titulo: 'Vida',             icono: '🏠', vacio: 'Trabajo, estudios, pareja, familia, mascotas.' },
  { id: 'gustos',       titulo: 'Gustos',           icono: '🎧', vacio: 'Comida, música, deportes, series, hobbies.' },
  { id: 'habilidades',  titulo: 'Habilidades',      icono: '🛠️', vacio: 'En qué te puede ayudar y qué tan bien.' },
  { id: 'personalidad', titulo: 'Personalidad',     icono: '🎭', vacio: 'Cómo habla, humor, puntualidad, si responde rápido.' },
  { id: 'relacion',     titulo: 'Relación con vos', icono: '🤝', vacio: 'Cómo se conocieron, desde cuándo, grupos en común.' },
  { id: 'afecto',       titulo: 'Afecto',           icono: '💛', vacio: 'Puntaje, tipo y si va subiendo o bajando.' },
  { id: 'red',          titulo: 'Red',              icono: '🕸️', vacio: 'A quién conoce y quién los presentó.' },
  { id: 'historia',     titulo: 'Historia',         icono: '📜', vacio: 'Momentos clave, juntadas, favores y deudas.' },
  { id: 'proximos',     titulo: 'Próximos pasos',   icono: '🧭', vacio: 'Cumple que viene, hace cuánto no hablan, temas pendientes.' },
];

export const RADAR_EJES: { id: RadarPersonaKey; label: string; corto: string }[] = [
  { id: 'carisma',      label: 'Carisma',      corto: 'Car' },
  { id: 'inteligencia', label: 'Inteligencia', corto: 'Int' },
  { id: 'economia',     label: 'Economía',     corto: 'Eco' },
  { id: 'etica',        label: 'Ética',        corto: 'Éti' },
  { id: 'energia',      label: 'Energía',      corto: 'Ene' },
];

// Temas que no se guardan aunque el agente los mande (ver docs/PERFIL_PERSONA_AGENTE.md).
const PROHIBIDOS = [
  'salud', 'enfermedad', 'medic', 'diagnost', 'religi', 'polit', 'partido',
  'documento', 'dni', 'pasaporte', 'cuil', 'cuit', 'ciclo', 'menstru',
  'orientacion sexual', 'sexualidad',
];

function sinAcentos(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** true si el campo habla de un tema que la ficha nunca guarda. */
export function esDatoProhibido(campo: string): boolean {
  const c = sinAcentos(campo);
  return PROHIBIDOS.some(p => c.includes(p));
}

const NIVEL: Record<ConfianzaDato, number> = { alta: 3, media: 2, baja: 1 };
const CONFIANZAS: ConfianzaDato[] = ['alta', 'media', 'baja'];

function datoValido(d: unknown): d is FSDatoPerfil {
  if (!d || typeof d !== 'object') return false;
  const x = d as Record<string, unknown>;
  return typeof x.campo === 'string' && x.campo.trim() !== ''
    && typeof x.valor === 'string' && x.valor.trim() !== ''
    && CONFIANZAS.includes(x.confianza as ConfianzaDato);
}

/**
 * Suma un dato a la lista. Si ya hay uno con el mismo campo, gana el de más
 * confianza (uno de confianza baja nunca pisa uno alto); si empatan, queda el
 * primero, que es el cargado a mano.
 */
function agregar(lista: FSDatoPerfil[], dato: FSDatoPerfil) {
  if (esDatoProhibido(dato.campo)) return;
  const clave = sinAcentos(dato.campo);
  const i = lista.findIndex(d => sinAcentos(d.campo) === clave);
  if (i === -1) { lista.push(dato); return; }
  if (NIVEL[dato.confianza] > NIVEL[lista[i].confianza]) lista[i] = dato;
}

const MANO = 'Cargado a mano';

function fechaCorta(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${d} ${meses[m - 1]}`;
}

export type FichaPersona = Record<CapaPerfil, FSDatoPerfil[]>;

/** Junta datos manuales y del agente en las 10 capas. */
export function armarFicha(
  p: FSPersona,
  grupos: FSGrupo[],
  relaciones: FSRelacion[],
  hoy: string = hoyLocal(),
): FichaPersona {
  const f = Object.fromEntries(CAPAS.map(c => [c.id, [] as FSDatoPerfil[]])) as FichaPersona;
  const mano = (capa: CapaPerfil, campo: string, valor: string | undefined, fuente = MANO) => {
    if (valor && valor.trim()) agregar(f[capa], { campo, valor: valor.trim(), confianza: 'alta', fuente });
  };

  // Identidad
  mano('identidad', 'Apodo', p.apodo);
  mano('identidad', 'Teléfono', p.telefono);
  mano('identidad', 'Email', p.email);
  const cumple = (p.fechasClave ?? []).find(x => x.tipo === 'cumple');
  if (cumple) mano('identidad', 'Cumpleaños', fechaCorta(cumple.fecha));

  // Gustos: los temas que le apasionan y los tags
  const pasiones = (p.sparks ?? []).filter(s => s.tipo === 'pasion').map(s => s.contenido);
  if (pasiones.length) mano('gustos', 'Temas que le apasionan', pasiones.join(' · '));
  if ((p.tags ?? []).length) mano('gustos', 'Tags', p.tags!.map(t => `#${t}`).join(' '));

  // Relación con vos
  const rel = relaciones.find(r => r.id === p.relacion);
  mano('relacion', 'Tipo', rel ? `${rel.icon} ${rel.label}` : p.relacion);
  mano('relacion', 'Cómo se conocieron', p.comoLaConoci);
  mano('relacion', 'Dónde', p.dondeLaConoci);
  const enComun = (p.grupos ?? []).map(id => grupos.find(g => g.id === id)).filter(Boolean) as FSGrupo[];
  if (enComun.length) mano('relacion', 'Grupos en común', enComun.map(g => `${g.icono ?? '👥'} ${g.nombre}`).join(', '));

  // Historia: últimas conexiones y deudas
  const conexiones = [...(p.conexiones ?? [])].sort((a, b) => b.fecha.localeCompare(a.fecha));
  conexiones.slice(0, 3).forEach(c => {
    agregar(f.historia, {
      campo: fechaCorta(c.fecha),
      valor: `${c.tipo[0].toUpperCase()}${c.tipo.slice(1)}${c.notas?.trim() ? `: ${c.notas.trim()}` : ''}`,
      confianza: 'alta', fuente: MANO,
    });
  });
  const abiertos = (p.pendientes ?? []).filter(x => !x.saldado);
  const leDebo  = abiertos.filter(x => x.direccion === 'le_debo').length;
  const meDebe  = abiertos.filter(x => x.direccion === 'me_debe').length;
  if (leDebo || meDebe) {
    mano('historia', 'Favores y deudas abiertas',
      [leDebo && `le debés ${leDebo}`, meDebe && `te debe ${meDebe}`].filter(Boolean).join(' · '));
  }

  // Próximos pasos
  if (cumple) {
    const prox = proximaOcurrencia(cumple.fecha, true, hoy);
    if (prox) mano('proximos', 'Cumple que viene', prox.dias === 0 ? '¡Hoy!' : `En ${prox.dias} días`, 'Calculado');
  }
  const ultimo = [p.ultimoContacto, conexiones[0]?.fecha].filter(Boolean).sort().pop();
  if (ultimo) {
    const dias = -diasHasta(ultimo, hoy);
    mano('proximos', 'Último contacto', dias <= 0 ? 'Hoy' : `Hace ${dias} días`, 'Calculado');
  }
  const preguntas = (p.sparks ?? []).filter(s => s.tipo === 'pregunta').map(s => s.contenido);
  if (preguntas.length) mano('proximos', 'Para preguntarle', preguntas.join(' · '));

  // Lo que mandó el agente
  const datos = p.perfil?.datos ?? {};
  for (const c of CAPAS) {
    const lista = datos[c.id];
    if (!Array.isArray(lista)) continue;
    lista.filter(datoValido).forEach(d => agregar(f[c.id], {
      campo: d.campo.trim(), valor: d.valor.trim(), confianza: d.confianza, fuente: d.fuente,
    }));
  }
  return f;
}

/** Valores del radar listos para el gráfico; null si no hay ninguno cargado. */
export function radarPersona(p: FSPersona): { eje: string; corto: string; valor: number }[] | null {
  const r = p.perfil?.radar ?? {};
  const hay = RADAR_EJES.some(e => typeof r[e.id] === 'number');
  if (!hay) return null;
  return RADAR_EJES.map(e => ({ eje: e.label, corto: e.corto, valor: limitar(r[e.id] ?? 0, 0, 10) }));
}

export function limitar(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}
