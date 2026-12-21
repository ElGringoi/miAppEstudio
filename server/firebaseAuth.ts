// Verificación del ID token de Firebase para las funciones de api/ (chat y transcripción).

/** Saca el token de un header `Authorization: Bearer <token>`. */
export function tokenDelHeader(valor: string | string[] | undefined): string | null {
  return typeof valor === 'string' && valor.startsWith('Bearer ') ? valor.slice(7) : null;
}

/**
 * Verifica el ID token de Firebase con el endpoint REST de Identity Toolkit y
 * devuelve el uid de su dueño (null si el token no es válido). La API key es la
 * del proyecto, así que un token de otro proyecto no pasa.
 */
export async function uidDelToken(idToken: string): Promise<string | null> {
  const apiKey = process.env.VITE_FIREBASE_API_KEY;
  if (!apiKey) throw new Error('Falta VITE_FIREBASE_API_KEY en el servidor');

  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as { users?: Array<{ localId?: string }> } | null;
  return data?.users?.[0]?.localId ?? null;
}
