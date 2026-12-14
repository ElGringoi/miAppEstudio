# Ficha de persona — cómo la llena un agente

La pestaña **Cerebro → Personas** muestra, por persona, una ficha con 10 capas y
un radar "Perfil de un vistazo". Lo cargado a mano (teléfono, cumple, grupos,
conexiones, sparks, pendientes) aparece solo; el resto lo escribe un agente
externo (n8n) en el campo `perfil` del doc de la persona.

## Dónde

`usuarios/{uid}/personas/{personaId}` → campo `perfil` (tipo `FSPerfilPersona`
en `front/src/types.ts`). Autenticación igual que en [INBOX_AGENTE.md](INBOX_AGENTE.md)
(service account + Admin SDK).

```json
{
  "perfil": {
    "actualizadoEn": "2026-12-13T23:00:00Z",
    "radar":  { "carisma": 8, "inteligencia": 9, "economia": 5, "etica": 8, "energia": 6 },
    "afecto": { "puntaje": 78, "tipo": "Amistad cercana", "tendencia": "sube", "motivo": "Más planes este mes" },
    "datos": {
      "vida": [
        { "campo": "Trabajo", "valor": "Diseñadora UX", "confianza": "alta", "fuente": "WhatsApp · 14 oct" }
      ]
    }
  }
}
```

- **Capas** (`datos`): `identidad`, `vida`, `gustos`, `habilidades`, `personalidad`,
  `relacion`, `afecto`, `red`, `historia`, `proximos`.
- **Confianza**: `alta` (lo dice la persona o es dato técnico), `media` (lo dice
  otro o se repite), `baja` (un solo indicio; se muestra con "(?)").
- Si un campo se repite, gana el de más confianza; un dato bajo nunca pisa uno alto.
- **Radar**: 0 a 10 por eje. También se edita a mano desde Editar.
- **Afecto**: `puntaje` 0 a 100; `tendencia` es `sube`, `baja` o `igual`.

## Qué no se guarda

Salud, religión, política, orientación sexual, número de documento y ciclo
menstrual. La app descarta cualquier dato cuyo `campo` hable de eso
(`esDatoProhibido` en `front/src/utils/fichaPersona.ts`), pero el agente no
debería mandarlos.

## Ojo al escribir

Usar `update` con la ruta `perfil.datos`, `perfil.afecto`, etc. (o `set` con
`merge: true`): al guardar desde la app se reescribe `perfil` conservando lo que
haya y pisando solo `radar`.
