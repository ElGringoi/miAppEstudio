/**
 * Cliente del dictado por voz: manda el audio grabado a /api/transcribir con el token
 * de la sesión de Firebase y devuelve el texto. La key de Groq nunca sale del servidor.
 */

import { auth } from './firebase';

/** Blob → base64 sin el prefijo "data:...;base64,". */
function aBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(String(lector.result).split(',')[1] ?? '');
    lector.onerror = () => reject(lector.error ?? new Error('No se pudo leer el audio'));
    lector.readAsDataURL(blob);
  });
}

export async function transcribirAudio(audio: Blob): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Iniciá sesión para dictar');

  const [token, base64] = await Promise.all([user.getIdToken(), aBase64(audio)]);
  const res = await fetch('/api/transcribir', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ audio: base64, tipo: audio.type }),
  });

  const data = (await res.json().catch(() => null)) as
    | { success: boolean; texto?: string; error?: string }
    | null;

  if (res.status === 404) throw new Error('El dictado no está disponible en este entorno.');
  if (!res.ok || !data?.success) throw new Error(data?.error || `Error ${res.status}`);
  return data.texto ?? '';
}
