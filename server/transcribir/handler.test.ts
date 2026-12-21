import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../../api/transcribir';

// Prueba la función de Vercel con fetch simulado: Identity Toolkit (token) y Groq (Whisper).

function respuesta() {
  const r = { codigo: 0, cuerpo: undefined as unknown };
  const res = {
    status(c: number) { r.codigo = c; return res; },
    json(b: unknown) { r.cuerpo = b; },
  };
  return { r, res };
}

const AUDIO = Buffer.from('audio de prueba').toString('base64');
let pedidoGroq: { url: string; form: FormData; headers: RequestInit['headers'] } | null = null;

beforeEach(() => {
  process.env.VITE_FIREBASE_API_KEY = 'clave-web';
  process.env.GROQ_API_KEY = 'clave-groq';
  delete process.env.ALLOWED_UIDS;
  pedidoGroq = null;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('identitytoolkit')) {
      const { idToken } = JSON.parse(String(init?.body));
      return idToken === 'token-bueno'
        ? new Response(JSON.stringify({ users: [{ localId: 'uid-1' }] }))
        : new Response('{}', { status: 400 });
    }
    pedidoGroq = { url, form: init?.body as FormData, headers: init?.headers };
    return new Response(JSON.stringify({
      text: ' Hoy estudié. Subtítulos realizados por la comunidad de Amara.org',
      segments: [{ text: ' Hoy estudié.', no_speech_prob: 0.02 }, { text: ' Subtítulos realizados por la comunidad de Amara.org', no_speech_prob: 0.9 }],
    }));
  }));
});

afterEach(() => vi.unstubAllGlobals());

const pedido = (body: unknown, token = 'token-bueno') => ({
  method: 'POST', headers: { authorization: `Bearer ${token}` }, body,
});

describe('api/transcribir', () => {
  it('transcribe y limpia el texto', async () => {
    const { r, res } = respuesta();
    await handler(pedido({ audio: AUDIO, tipo: 'audio/webm;codecs=opus' }), res);
    expect(r.codigo).toBe(200);
    expect(r.cuerpo).toEqual({ success: true, texto: 'Hoy estudié.' });

    expect(pedidoGroq?.url).toBe('https://api.groq.com/openai/v1/audio/transcriptions');
    expect(pedidoGroq?.headers).toEqual({ Authorization: 'Bearer clave-groq' });
    const archivo = pedidoGroq?.form.get('file') as File;
    expect(archivo.name).toBe('audio.webm');
    expect(Buffer.from(await archivo.arrayBuffer()).toString()).toBe('audio de prueba');
    expect(pedidoGroq?.form.get('model')).toBe('whisper-large-v3-turbo');
    expect(pedidoGroq?.form.get('language')).toBe('es');
  });

  it('pide sesión válida', async () => {
    const sinToken = respuesta();
    await handler({ method: 'POST', headers: {}, body: {} }, sinToken.res);
    expect(sinToken.r.codigo).toBe(401);

    const tokenMalo = respuesta();
    await handler(pedido({ audio: AUDIO, tipo: 'audio/mp4' }, 'token-malo'), tokenMalo.res);
    expect(tokenMalo.r.codigo).toBe(401);
  });

  it('respeta ALLOWED_UIDS', async () => {
    process.env.ALLOWED_UIDS = 'otro-uid';
    const { r, res } = respuesta();
    await handler(pedido({ audio: AUDIO, tipo: 'audio/mp4' }), res);
    expect(r.codigo).toBe(403);
  });

  it('rechaza formatos y audios inválidos sin llamar a Groq', async () => {
    const formato = respuesta();
    await handler(pedido({ audio: AUDIO, tipo: 'video/mp4' }), formato.res);
    expect(formato.r.codigo).toBe(415);

    const vacio = respuesta();
    await handler(pedido({ audio: '', tipo: 'audio/mp4' }), vacio.res);
    expect(vacio.r.codigo).toBe(400);
    expect(pedidoGroq).toBeNull();
  });

  it('solo acepta POST', async () => {
    const { r, res } = respuesta();
    await handler({ method: 'GET', headers: {} }, res);
    expect(r.codigo).toBe(405);
  });
});
