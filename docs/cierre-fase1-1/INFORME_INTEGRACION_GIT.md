# SIGTA — Cierre de Fase 1.1: revisión para integración Git

**Fecha de revisión:** 4 de diciembre de 2026  
**Repositorio:** `rafaellopezotero-2025/sigta`  
**Alcance:** inspección y propuesta de incorporación; el scaffold y los cambios locales no forman parte de esta publicación.

## Dictamen

**APTO CON OBSERVACIONES.**

El scaffold y la documentación superan las verificaciones locales disponibles. No se detectaron secretos conocidos ni datos sanitarios reales. Antes de incorporar el trabajo, se deben revisar por separado las modificaciones locales preexistentes de README y arquitectura, y confirmar la versión de pnpm y el estado de la excepción temporal de edad cuando el registro npm responda.

## A. Estado inicial

- Rama local: `main`.
- HEAD y referencia local `origin/main`: `ffe64c9b58d0ab86dc2126c7e80509a96fbfc847`.
- La API de GitHub confirmó que `main` también apuntaba a ese commit al momento de la revisión.
- Ramas locales adicionales: `backup/sigta-pre-push-1a9fec8` y `backup/sigta-pushed-local-6b84a7e`.
- El remoto visible es `https://github.com/rafaellopezotero-2025/sigta.git`. La rama remota `main) no tiene protección configurada según la respuesta de GitHub.
- Archivos rastreados modificados localmente: `README.md` y `ARQUITECTURA_SIGTA.md`. Ambos cambios existían antes de esta auditoría y no se alteraron en ella.
- Archivos nuevos sin seguimiento: 35.
- No había cambios preparados ni archivos eliminados.
- Los tres informes `docs/auditoria-fase1/01-estado-y-hallazgos.txt`, `02-riesgos-y-recomendaciones.txt` y `03-compatibilidad-verificaciones-y-dictamen.txt` ya están rastreados y sin cambios.

La comparación remota se hizo mediante lectura de GitHub; no se actualizó la referencia local con fetch.

## B. Inventario

Las rutas siguientes son relativas a la raíz del repositorio.

### A. Scaffold de Fase 1

Cada ruta enumerada tiene estado Git `??`; se recomienda incorporarla después de revisar el conjunto:

- Variables y exclusiones: `.env.example`, `.gitignore`.
- Frontend: `apps/web/components.json`, `apps/web/index.html`, `apps/web/package.json`, `apps/web/src/app/AppLayout.tsx`, `apps/web/src/components/BrandMark.tsx`, `apps/web/src/components/ui/button.tsx`, `apps/web/src/features/home/HomePage.tsx`, `apps/web/src/features/home/NotFoundPage.tsx`, `apps/web/src/main.tsx`, `apps/web/src/router.tsx`, `apps/web/src/shared/lib/supabase.ts`, `apps/web/src/shared/lib/utils.ts`, `apps/web/src/styles.css`, `apps/web/tsconfig.app.json`, `apps/web/tsconfig.json`, `apps/web/tsconfig.node.json`, `apps/web/vite.config.ts`, `apps/web/vitest.config.ts`.
- Manifiestos: `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`.
- Documentación base y estructura: `backend/api-sigta/README.md`, `docs/README.md`, `infra/compose/README.md`.
- Supabase: `supabase/.gitignore`, `supabase/migrations/README.md`, `supabase/seed/README.md`.

### B. Correcciones y documentación de Fase 1.1

También tienen estado `??`. Son parte del conjunto nuevo y conviene incorporarlas junto con los archivos relacionados:

- Validación de entorno y pruebas: `apps/web/src/shared/lib/env.ts`, `apps/web/src/shared/lib/env.test.ts`.
- Escáner local: `scripts/check-secrets.mjs`.
- Plan de la fase siguiente: `docs/FASE_2_PLAN.md`.
- Archivos con base de scaffold y precisiones de Fase 1.1: `.env.example`, `backend/api-sigta/README.md`, `docs/README.md`, `pnpm-workspace.yaml`, `supabase/README.md`, `supabase/config.jsonc`.

Como estos archivos completos siguen sin seguimiento y no hay una instantánea previa de Fase 1 en Git, no se puede separar su contenido con rigor en commits históricos distintos por fase.

### C. Modificaciones preexistentes; revisar aparte

Tienen estado `M` y no deben incluirse automáticamente en el commit del scaffold:

- `README.md`: documentación local de Fase 1/Fase 1.1 sobre el README existente en Git.
- `ARQUITECTURA_SIGTA.md`: cambios editoriales locales en secciones 1, 18 y 25.2.

Ambos requieren una revisión independiente antes de decidir su incorporación.

### D. Archivos locales excluidos

Git informa como ignorados:

- `.pnpm-cache/`, `.pnpm-store/`, `.supabase-home/`.
- `node_modules/` y `apps/web/node_modules/), incluidos directorios anidados.
- `apps/web/dist/`.
- `supabase/.temp/`.

No incorporar dependencias, cachés, artefactos de compilación ni estado temporal de la CLI. En la búsqueda de archivos sensibles, la única ruta de entorno encontrada fue `.env.example`; no se encontraron archivos de claves privadas en las rutas no ignoradas.

### E. Archivos dudosos

No se identificaron archivos nuevos con destino indefinido. La vigencia de la excepción de edad de `lucide-react` y la actualización del pin de pnpm son verificaciones pendientes, no archivos de destino dudoso.

## C. Seguridad y coherencia documental

### Resultado de seguridad

- `pnpm check:secrets`: sin patrones conocidos. El escáner no imprime valores y advierte que no reemplaza escaneo de GitHub ni controles de CI.
- No se encontró un `.env` real ni claves administrativas, `sb_secret_`, bloques de claves privadas o valores asignados a `service_role`.
- No se encontraron registros, fixtures o datos personales/sanitarios reales en el scaffold inspeccionado.
- El resultado del escáner es heurístico y no cubre secretos desconocidos ni demuestra que el historial remoto nunca haya contenido secretos.
- La validación de la clave JWT heredada inspecciona el claim `role=anon`; es una validación de configuración de cliente, no verifica firmas ni reemplaza autorización/RLS server-side.

### Documentación

La revisión de `README.md`, `ARQUITECTURA_SIGTA.md`, `docs/FASE_2_PLAN.md`, `supabase/README.md`, `backend/api-sigta/README.md` e `infra/compose/README.md) encontró coherencia en que:

- La arquitectura es el documento rector y su aprobación institucional está pendiente.
- No se presenta SIGTA como listo para producción.
- Supabase se describe como CLI local en esta fase; self-hosted queda como despliegue futuro.
- La API de dominio no está implementada ni tiene framework/endpoints elegidos.
- No hay tablas, migraciones, policies RLS ni buckets implementados.
- El plan de Fase 2 empieza por el diseño y revisión del modelo y no incorpora SQL.

Observaciones de seguridad y operación pendientes:

- En `supabase/config.jsonc`, el registro local está habilitado (`enable_signup: true)) y la longitud mínima de contraseña vale 6. La documentación aclara que esta configuración es local; dichos parámetros requieren decisión y ajuste antes de una instalación institucional.
- La validación de Supabase CLI informó configuración válida, sin errores ni advertencias, con `unknown_values: 7). No se inició ningún servicio ni se consultó una base.
- El pin actual es pnpm `11.25.0`; la documentación propone evaluar `11.29.0), que el proyecto pnpm describe con correcciones de seguridad. No fue instalada ni probada esa versión. [Notas oficiales de pnpm 11.29.0](https://pnpm.io/blog/releases/11.29.0)
- El registro npm falló durante la consulta de metadatos. npm muestra que `lucide-react@1.87.0` se publicó “a day ago”, sin la precisión necesaria para confirmar el umbral de 24 horas. La retirada de la excepción permanece pendiente de confirmación con el registro. [Historial de versiones de lucide-react](https://www.npmjs.com/package/lucide-react?activeTab=versions)
- README y el plan de Fase 2 ya describen la excepción como temporal y condicionan cambios a validaciones, pero no consignan que la consulta al registro falló ni la incertidumbre de la edad actual. Conviene aclararlo antes de publicar esos documentos.

## D. Verificaciones

| Comando | Resultado |
|---|---|
| `git status --short --branch --untracked-files=all` | `main...origin/main`; dos modificados y 35 nuevos sin seguimiento. |
| `git branch --all --verbose --no-abbrev` | `main` y `origin/main` en `ffe64c9`; dos ramas locales de respaldo. |
| `git diff --stat` | Dos archivos rastreados modificados; los archivos nuevos no aparecen en este diff. |
| `git diff --check` | Código 0; avisos de conversión LF/CRLF en README y arquitectura. |
| `pnpm install --frozen-lockfile` | Código 0; lockfile aceptado y dependencias ya disponibles. La consulta de metadatos falló con `ERR_PNPM_META_FETCH_FAIL`. |
| `pnpm typecheck` | Aprobado. |
| `pnpm test` | Aprobado: 12 pruebas. |
| `pnpm build` | Aprobado; generó artefactos locales ignorados en `apps/web/dist/`. |
| `pnpm check:secrets` | Aprobado, sin hallazgos. |
| `pnpm exec supabase config validate` | Configuración válida, 7 valores desconocidos, sin errores ni advertencias. |
| Búsqueda de archivos `.env` y claves | Solo `.env.example`; no se encontraron claves privadas en rutas no ignoradas. |

No se ejecutaron Docker, servicios Supabase, SQL, pruebas de base de datos/RLS ni pruebas de API. No hay implementación que permita ejecutarlas.

## E. Propuesta de incorporación

1. Tras autorización, trabajar desde una rama nueva basada en el `main` confirmado.
2. Incorporar los 35 archivos sin seguimiento como un conjunto de scaffold y consolidación Fase 1/1.1, después de la revisión final de seguridad.
3. Revisar y autorizar aparte `README.md` y `ARQUITECTURA_SIGTA.md); no mezclarlos automáticamente con el scaffold.
4. Excluir directorios ignorados, archivos de entorno reales, cachés y artefactos.
5. Antes de publicar, confirmar que el registro responde, validar pnpm elegido y decidir si se retira la excepción de `lucide-react).

No hay colisiones de ruta para los 35 archivos nuevos según el estado de GitHub revisado. Las dos rutas ya existentes con cambios locales requieren atención separada. Una separación fiable entre commits de Fase 1 y Fase 1.1 no es posible sin una instantánea previa de los archivos; se recomienda un commit del scaffold nuevo y otro posterior solo para las modificaciones documentales autorizadas.

## F. Estado al cierre de la revisión

Durante la auditoría no se ejecutaron `git add`, `git commit`, `git push`, cambios de rama ni escrituras remotas. No se modificó `ARQUITECTURA_SIGTA.md`. Los archivos locales de código y documentación se preservaron. La compilación regeneró archivos bajo el directorio ignorado `apps/web/dist/`.

La publicación de este informe es una operación documental posterior y agrega únicamente este archivo a GitHub; no incorpora el scaffold ni los cambios locales evaluados.

## G. Dictamen final

**APTO CON OBSERVACIONES.**

La incorporación puede prepararse cuando se autorice, con exclusión de archivos ignorados y revisión independiente de README y arquitectura. La versión de pnpm y la excepción de edad deben quedar pendientes hasta recuperar acceso fiable al registro npm.
