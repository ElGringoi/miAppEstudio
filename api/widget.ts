// GET /api/widget — resumen numérico de hábitos y Rocas para los widgets del celular.
// Pública y sin login (un widget no puede guardar claves), por eso devuelve solo números.
// Variables en Vercel: WIDGET_SERVICE_ACCOUNT (JSON de la cuenta de servicio) y WIDGET_UID.

import type { IncomingMessage, ServerResponse } from 'node:http';
import { hoyArgentina } from '../server/diario/fecha.js';
import { leerCuenta, leerVarias } from '../server/widget/firestore.js';
import { resumir, type HabitoWidget, type RocaWidget } from '../server/widget/resumen.js';

export default async function handler(_req: IncomingMessage, res: ServerResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  try {
    const uid = process.env.WIDGET_UID;
    if (!uid) throw new Error('Falta WIDGET_UID');
    const [habitos, rocas] = await leerVarias(leerCuenta(process.env.WIDGET_SERVICE_ACCOUNT), uid, ['habitos', 'rocas']);
    res.statusCode = 200;
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.end(JSON.stringify(resumir(habitos as HabitoWidget[], rocas as RocaWidget[], hoyArgentina())));
  } catch (e) {
    console.error('[widget] error armando el resumen', e);
    res.statusCode = 500;
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ error: 'No se pudo armar el resumen' }));
  }
}
