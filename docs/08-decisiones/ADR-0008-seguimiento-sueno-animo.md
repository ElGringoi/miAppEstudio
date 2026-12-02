# ADR-0008: Guardar sueño y ánimo por día en una colección nueva

- **Estado:** ✅ aceptada e implementada en esta PR
- **Fecha:** 2026-12-01
- **Decide:** Gastón
- **Relacionado:** [datos-er.md](../04-arquitectura/datos-er.md), [ADR-0006](ADR-0006-firestore-rules.md) (reglas solo en la consola), `front/src/components/GrillaHabitos.tsx`, `front/src/components/SeguimientoDiario.tsx`

## Contexto

Gastón lleva a mano un tracker en papel del mes: una grilla de hábitos día por día (✓ / ✗), un gráfico de horas de sueño y un gráfico de ánimo en 5 niveles (Muy feliz, Feliz, Neutral, Cansado, Triste). Pidió tener eso dentro de la app.

Lo de hábitos ya existe: `habitos[].completedDates` guarda los días completados, así que la grilla se puede armar sin cambiar el esquema (`front/src/utils/seguimiento.ts`).

Sueño y ánimo **no existen** en el modelo (`front/src/types.ts`). No son hábitos: no tienen XP, racha ni recurrencia. Hay que guardarlos en algún lado.

## Opciones

| Opción | A favor | En contra |
|---|---|---|
| A. Colección `usuarios/{uid}/seguimiento/{YYYY-MM-DD}` con `sueno` y `animo` | Un doc chico por día; se escribe solo el campo que cambió (`setDoc` con `merge`); sin límite de crecimiento | Colección nueva: hay que revisar las reglas en la consola |
| B. Campos nuevos dentro de cada `habitos` | No suma colección | Sueño y ánimo no son hábitos; ensucia `FSHabito` y el recorte de 90 días |
| C. Un solo doc `seguimiento/main` con un mapa por fecha | Una sola lectura | Crece sin control en un doc (límite de 1 MiB de Firestore) y cada cambio reescribe todo el mapa |

## Decisión

Elegimos la **opción A**: una colección `seguimiento` con un doc por fecha, id = `YYYY-MM-DD` (fecha local de Argentina, ver [ADR-0007](ADR-0007-fecha-local.md)). Campos opcionales: `sueno` (horas, de 0 a 24, pasos de media hora) y `animo` (1 a 5).

## Consecuencias

- **Mejora:** la grilla y los gráficos salen de datos que ya existen o de un doc chico por día. Los hábitos no cambian de esquema.
- **Empeora / cuesta:** una colección más que leer al abrir la app (ahora son 21 listeners). Las reglas de Firestore viven solo en la consola: si no permiten escribir en `usuarios/{uid}/seguimiento`, guardar falla y la app muestra el aviso "No se pudo guardar el seguimiento".
- **Limitación conocida:** `FSHabito` no guarda la fecha de alta. Un hábito creado a mitad de mes aparece como "No hecho" en los días anteriores a su alta.
- **Hay que hacer:**
  1. Confirmar en la consola de Firebase que la regla de `usuarios/{uid}/{documento}` deja leer y escribir al dueño (o agregar `seguimiento`).
  2. Actualizar [datos-er.md](../04-arquitectura/datos-er.md) y [CLAUDE.md](../../CLAUDE.md) (hecho en esta PR).

## Cómo sabemos si salió bien

- Gastón carga sueño o ánimo al menos 3 días por semana durante 4 semanas seguidas. Se mide a mano con el historial de `seguimiento`.
- Cero errores de escritura en consola al guardar sueño o ánimo.
