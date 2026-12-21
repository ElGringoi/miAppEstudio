import { useState, type ChangeEvent } from 'react';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { prepararFotoPerfil } from '../lib/fotoPerfil';

interface Props {
  /** Foto que se ve ahora (propia, de Google o null). */
  foto: string | null;
  /** Hay una foto propia guardada (se puede quitar para volver a la de Google). */
  tieneFotoPropia: boolean;
  iniciales: string;
  onGuardar: (foto: string | null) => Promise<void>;
}

/** Ajustes → Foto de perfil: elegir una imagen (galería o cámara) o quitar la propia. */
export function FotoPerfilEditor({ foto, tieneFotoPropia, iniciales, onGuardar }: Props) {
  const [estado, setEstado] = useState<'listo' | 'guardando'>('listo');
  const [mensaje, setMensaje] = useState<{ tono: 'ok' | 'error'; texto: string } | null>(null);

  async function guardar(nueva: string | null, ok: string) {
    setEstado('guardando');
    setMensaje(null);
    try {
      await onGuardar(nueva);
      setMensaje({ tono: 'ok', texto: ok });
    } catch (e) {
      console.error('No se pudo guardar la foto de perfil', e);
      setMensaje({ tono: 'error', texto: 'No se pudo guardar la foto. Probá de nuevo.' });
    } finally {
      setEstado('listo');
    }
  }

  async function elegir(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = ''; // permite volver a elegir el mismo archivo
    if (!archivo) return;
    setEstado('guardando');
    setMensaje(null);
    let nueva: string;
    try {
      nueva = await prepararFotoPerfil(archivo);
    } catch (err) {
      setEstado('listo');
      setMensaje({ tono: 'error', texto: err instanceof Error ? err.message : 'No pude abrir esa imagen.' });
      return;
    }
    await guardar(nueva, 'Foto actualizada.');
  }

  const guardando = estado === 'guardando';

  return (
    <div>
      <p className="mb-3 text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Foto de perfil</p>
      <div className="flex items-center gap-4">
        <div className="relative h-16 w-16 shrink-0">
          {foto
            ? <img src={foto} alt="Tu foto de perfil" referrerPolicy="no-referrer" className="h-16 w-16 rounded-full object-cover ring-2 ring-primary/60" />
            : <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-container-high text-xl font-extrabold text-on-surface" aria-hidden="true">{iniciales}</div>}
          {guardando && (
            <div className="absolute inset-0 flex items-center justify-center rounded-full bg-surface/70">
              <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-on-primary transition-opacity focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 focus-within:ring-offset-surface hover:opacity-90 ${guardando ? 'pointer-events-none opacity-50' : ''}`}>
            <Camera className="h-4 w-4" aria-hidden="true" />
            {foto ? 'Cambiar foto' : 'Subir foto'}
            <input type="file" accept="image/*" className="sr-only" onChange={elegir} disabled={guardando} />
          </label>
          {tieneFotoPropia && (
            <button type="button" onClick={() => void guardar(null, 'Foto quitada.')} disabled={guardando}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-error disabled:opacity-50">
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Quitar
            </button>
          )}
        </div>
      </div>
      <p role="status" className={`mt-2 min-h-4 text-xs ${mensaje?.tono === 'error' ? 'text-error' : 'text-on-surface-variant'}`}>
        {mensaje?.texto ?? (tieneFotoPropia ? '' : 'Si no subís una, se usa la de tu cuenta de Google.')}
      </p>
    </div>
  );
}
