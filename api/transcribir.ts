/**
 * Función serverless de Vercel: transcribe a texto un audio grabado en la app (dictado por voz).
 * - Verifica la sesión (token de Firebase Auth) y, si está definida, la lista ALLOWED_UIDS
 * - Limita transcripciones por minuto y el tamaño del audio
 * - Llama a Whisper en Groq con la key del servidor (GROQ_API_KEY); el audio no se guarda
 */

import { crearLimitador, uidPermitido, uidsPermitidos } from '../server/cerebro/limites.js';
import { tokenDelHeader, uidDelToken } from '../server/firebaseAuth.js';
import {
  MODELO_TRANSCRIPCION, TRANSCRIPCIONES_POR_MINUTO, decodificarAudio, extensionDeAudio, limpiarTranscripcion,
  type SegmentoWhisper,
} from '../server/transcribir/audio.js';

// Tipos mínimos del request/response de Vercel (evita agregar dependencias)
interface RequestLike {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ResponseLike {
  status(code: number): ResponseLike;
  json(body: unknown): void;
}

const puedeTranscribir = crearLimitador(TRANSCRIPCIONES_POR_MINUTO);

const ERRORES_AUDIO = {
  vacio: 'No llegó ningún audio',
  invalido: 'El audio llegó dañado',
  grande: 'El audio es demasiado largo (máximo 3 minutos)',
} as const;

export default async function handler(req: RequestLike, res: ResponseLike) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const token = tokenDelHeader(req.headers.authorization);
  if (!token) return res.status(401).json({ success: false, error: 'Unauthorized' });

  try {
    const uid = await uidDelToken(token);
    if (!uid) return res.status(401).json({ success: false, error: 'Invalid token' });

    if (!uidPermitido(uid, uidsPermitidos(process.env.ALLOWED_UIDS))) {
      return res.status(403).json({ success: false, error: 'El dictado es privado' });
    }
    if (!puedeTranscribir(uid)) {
      return res.status(429).json({ success: false, error: 'Demasiados audios seguidos. Esperá un minuto.' });
    }

    const body = (req.body ?? {}) as { audio?: unknown; tipo?: unknown };
    const extension = extensionDeAudio(body.tipo);
    if (!extension) return res.status(415).json({ success: false, error: 'Formato de audio no soportado' });

    const audio = decodificarAudio(body.audio);
    if (!audio.ok) {
      return res.status(audio.error === 'grande' ? 413 : 400).json({ success: false, error: ERRORES_AUDIO[audio.error] });
    }

    const groqKey = process.env.GROQ_API_KEY;
    if (!groqKey) return res.status(500).json({ success: false, error: 'Falta GROQ_API_KEY en el servidor' });

    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(audio.datos)], { type: String(body.tipo) }), `audio.${extension}`);
    form.append('model', MODELO_TRANSCRIPCION);
    form.append('language', 'es');
    form.append('response_format', 'verbose_json');
    form.append('temperature', '0');

    const groqRes = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqKey}` },
      body: form,
    });

    const data = (await groqRes.json().catch(() => null)) as
      | { text?: string; segments?: SegmentoWhisper[]; error?: { message?: string } }
      | null;

    if (!groqRes.ok) {
      return res.status(502).json({ success: false, error: data?.error?.message || `Groq respondió ${groqRes.status}` });
    }

    const texto = limpiarTranscripcion(data?.text ?? '', data?.segments);
    return res.status(200).json({ success: true, texto });
  } catch (error) {
    console.error('Error en transcribir:', error);
    const msg = error instanceof Error ? error.message : 'Error desconocido';
    return res.status(500).json({ success: false, error: msg });
  }
}
