// Lectura de Firestore desde el servidor con una cuenta de servicio, por REST y sin
// dependencias: firma un JWT con node:crypto y lo cambia por un token de acceso.

import { createSign } from 'node:crypto';

type Cuenta = { client_email: string; private_key: string; project_id: string };
type ValorFS = {
  stringValue?: string; integerValue?: string; doubleValue?: number; booleanValue?: boolean; nullValue?: null;
  arrayValue?: { values?: ValorFS[] }; mapValue?: { fields?: Record<string, ValorFS> };
};

export function leerCuenta(json: string | undefined): Cuenta {
  if (!json) throw new Error('Falta WIDGET_SERVICE_ACCOUNT');
  const c = JSON.parse(json) as Partial<Cuenta>;
  if (!c.client_email || !c.private_key || !c.project_id) throw new Error('WIDGET_SERVICE_ACCOUNT incompleta');
  return c as Cuenta;
}

const b64 = (s: string | Buffer) => Buffer.from(s).toString('base64url');

async function tokenDe(c: Cuenta): Promise<string> {
  const ahora = Math.floor(Date.now() / 1000);
  const cuerpo = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64(JSON.stringify({
    iss: c.client_email, scope: 'https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token', iat: ahora, exp: ahora + 3600,
  }));
  const firma = createSign('RSA-SHA256').update(cuerpo).sign(c.private_key);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: cuerpo + '.' + b64(firma) }),
  });
  if (!res.ok) throw new Error('Token de Google: ' + res.status);
  return ((await res.json()) as { access_token: string }).access_token;
}

/** Convierte un valor de la API REST de Firestore a JSON común. */
export function valorDe(v: ValorFS): unknown {
  if (v.stringValue !== undefined) return v.stringValue;
  if (v.integerValue !== undefined) return Number(v.integerValue);
  if (v.doubleValue !== undefined) return v.doubleValue;
  if (v.booleanValue !== undefined) return v.booleanValue;
  if (v.arrayValue) return (v.arrayValue.values ?? []).map(valorDe);
  if (v.mapValue) return Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, valorDe(x)]));
  return null;
}

/** Todos los documentos de usuarios/{uid}/{coleccion}. */
export async function leerColeccion(c: Cuenta, uid: string, coleccion: string, token?: string): Promise<Record<string, unknown>[]> {
  const t = token ?? await tokenDe(c);
  const base = `https://firestore.googleapis.com/v1/projects/${c.project_id}/databases/(default)/documents/usuarios/${encodeURIComponent(uid)}/${coleccion}`;
  const docs: Record<string, unknown>[] = [];
  let pagina = '';
  for (let i = 0; i < 20; i++) {
    const res = await fetch(base + '?pageSize=300' + (pagina ? '&pageToken=' + encodeURIComponent(pagina) : ''), { headers: { Authorization: 'Bearer ' + t } });
    if (!res.ok) throw new Error(`Firestore ${coleccion}: ${res.status}`);
    const data = (await res.json()) as { documents?: { fields?: Record<string, ValorFS> }[]; nextPageToken?: string };
    for (const d of data.documents ?? []) docs.push(valorDe({ mapValue: { fields: d.fields } }) as Record<string, unknown>);
    if (!data.nextPageToken) break;
    pagina = data.nextPageToken;
  }
  return docs;
}

export async function leerVarias(c: Cuenta, uid: string, colecciones: string[]): Promise<Record<string, unknown>[][]> {
  const token = await tokenDe(c);
  return Promise.all(colecciones.map(col => leerColeccion(c, uid, col, token)));
}
