# ADR-0009: Guardar la foto de perfil propia como data URL en `perfil/main`

- **Estado:** ✅ aceptada e implementada en esta PR
- **Fecha:** 2026-12-21
- **Decide:** Gastón
- **Relacionado:** [datos-er.md](../04-arquitectura/datos-er.md), [ADR-0006](ADR-0006-firestore-rules.md) (reglas solo en la consola), `front/src/components/FotoPerfilEditor.tsx`, `front/src/lib/fotoPerfil.ts`, `front/src/utils/fotoPerfil.ts`

## Contexto

El avatar (menú lateral y héroe del Dashboard) mostraba solo `user.photoURL` de la cuenta de Google o, si no había, las iniciales. Gastón pidió poder ponerse una foto de perfil propia.

La app no usa ningún servicio de archivos: no hay `firebase/storage` en el código, y desde octubre de 2024 los buckets nuevos de Cloud Storage para Firebase piden el plan Blaze. `updateProfile({ photoURL })` de Firebase Auth solo acepta URLs cortas, no una imagen.

## Opciones

| Opción | A favor | En contra |
|---|---|---|
| A. Achicar la foto en el navegador (256 × 256, JPEG) y guardarla como data URL en `usuarios/{uid}/perfil/main` | Sin servicios nuevos ni plan pago; ~5–30 KB; se lee con el resto de los datos y queda en la caché offline | Un doc nuevo (revisar reglas); la foto no tiene URL pública |
| B. Firebase Storage + `photoURL` | Lo "estándar" para archivos | Plan Blaze, reglas de Storage, otra dependencia |
| C. Servicio externo (Cloudinary, Vercel Blob) | URL pública | Otro proveedor y otra key; sube una foto personal a un tercero |

## Decisión

Elegimos la **opción A**: doc único `perfil/main` con `foto` (data URL `image/jpeg`, recortado al centro, 256 × 256, calidad 0,85, tope 200 000 caracteres) y `actualizada` (ISO). "Quitar" borra el campo `foto` con `deleteField()` y se vuelve a la foto de Google.

## Consecuencias

- **Mejora:** foto propia en el menú lateral, el héroe del Dashboard y Ajustes, sin servicios nuevos. Prioridad: foto propia → foto de Google → iniciales (`fotoAMostrar`).
- **Empeora / cuesta:** un listener más al abrir la app. **No** cuenta para `TOTAL_LISTENERS`: si las reglas no dejan leer `perfil`, la app carga igual y usa la foto de Google (el error queda en la consola).
- **Hay que hacer:**
  1. Confirmar en la consola de Firebase que la regla de `usuarios/{uid}/{documento}` deja leer y escribir al dueño (o agregar `perfil`). Si no, guardar la foto muestra "No se pudo guardar la foto".
  2. Actualizar [datos-er.md](../04-arquitectura/datos-er.md) y [CLAUDE.md](../../CLAUDE.md) (hecho en esta PR).

## Cómo sabemos si salió bien

- Gastón sube una foto desde el celular y la ve en el menú y el Dashboard en la compu y en el celular.
- Cero errores `[firestore] perfil` en la consola.
