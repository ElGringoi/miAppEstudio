/**
 * Dictado por voz: graba con el micrófono y, al detener, manda el audio a /api/transcribir.
 * El texto llega por `onTexto`; quien lo usa decide dónde agregarlo (ver unirDictado).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { transcribirAudio } from '../lib/transcribir-api';
import {
  MAX_BYTES_DICTADO, MAX_SEGUNDOS_DICTADO, elegirFormatoGrabacion, mensajeErrorDictado,
} from '../utils/dictado';

export type EstadoDictado = 'inactivo' | 'pidiendo' | 'grabando' | 'transcribiendo';

/** El navegador puede grabar audio (en http sin TLS o navegadores viejos, no). */
export function dictadoDisponible(): boolean {
  return typeof navigator !== 'undefined'
    && typeof navigator.mediaDevices?.getUserMedia === 'function'
    && typeof MediaRecorder !== 'undefined';
}

export function useDictado(onTexto: (texto: string) => void) {
  const [estado, setEstado] = useState<EstadoDictado>('inactivo');
  const [segundos, setSegundos] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const grabador = useRef<MediaRecorder | null>(null);
  const flujo = useRef<MediaStream | null>(null);
  const reloj = useRef<number | null>(null);
  const descartar = useRef(false);
  const montado = useRef(true);
  const onTextoRef = useRef(onTexto);
  useEffect(() => { onTextoRef.current = onTexto; });

  // Apaga el reloj y el micrófono (el indicador de grabación del celular se va).
  const liberar = useCallback(() => {
    if (reloj.current !== null) { window.clearInterval(reloj.current); reloj.current = null; }
    flujo.current?.getTracks().forEach(t => t.stop());
    flujo.current = null;
  }, []);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      descartar.current = true;
      if (grabador.current?.state === 'recording') grabador.current.stop();
      liberar();
    };
  }, [liberar]);

  const detener = useCallback(() => {
    if (grabador.current?.state === 'recording') grabador.current.stop();
  }, []);

  const cancelar = useCallback(() => {
    descartar.current = true;
    detener();
  }, [detener]);

  const limpiarError = useCallback(() => setError(null), []);

  const empezar = useCallback(async () => {
    if (grabador.current || flujo.current) return;
    setError(null);
    setEstado('pidiendo');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      if (!montado.current) { stream.getTracks().forEach(t => t.stop()); return; }
      flujo.current = stream;

      const tipo = elegirFormatoGrabacion(t => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, { ...(tipo ? { mimeType: tipo } : {}), audioBitsPerSecond: 32_000 });
      const partes: Blob[] = [];
      descartar.current = false;

      rec.ondataavailable = e => { if (e.data.size > 0) partes.push(e.data); };
      rec.onstop = async () => {
        liberar();
        grabador.current = null;
        if (descartar.current || !montado.current) { if (montado.current) setEstado('inactivo'); return; }

        const audio = new Blob(partes, { type: rec.mimeType || tipo || 'audio/webm' });
        if (audio.size === 0) { setEstado('inactivo'); setError('No se grabó nada. Probá de nuevo.'); return; }
        if (audio.size > MAX_BYTES_DICTADO) { setEstado('inactivo'); setError('El audio es demasiado largo.'); return; }

        setEstado('transcribiendo');
        try {
          const texto = await transcribirAudio(audio);
          if (!montado.current) return;
          if (texto) onTextoRef.current(texto);
          else setError('No escuché nada. Probá hablando más cerca del micrófono.');
        } catch (e) {
          if (montado.current) setError(mensajeErrorDictado(e));
        } finally {
          if (montado.current) setEstado('inactivo');
        }
      };

      grabador.current = rec;
      rec.start();
      const inicio = Date.now();
      setSegundos(0);
      setEstado('grabando');
      reloj.current = window.setInterval(() => {
        const s = (Date.now() - inicio) / 1000;
        setSegundos(s);
        if (s >= MAX_SEGUNDOS_DICTADO && rec.state === 'recording') rec.stop();
      }, 250);
    } catch (e) {
      liberar();
      grabador.current = null;
      if (montado.current) { setError(mensajeErrorDictado(e)); setEstado('inactivo'); }
    }
  }, [liberar]);

  return { estado, segundos, error, empezar, detener, cancelar, limpiarError };
}
