# SIGTA — Informe de preparación de Fase 3.0

**Estado:** paquete de propuestas para revisión; no constituye aprobación institucional ni autorización de implementación.
**Fecha de revisión:** 15 de diciembre de 2026.
**Rama:** `feature/sigta-fase3-preparacion`.
**Base:** `origin/main` en `ab61519a2b18b3383e785355229742bf701e77b6`.

## 1. Propósito y alcance

Este paquete organiza las decisiones que deben cerrarse para preparar el diseño de base de datos y las primeras entregas de SIGTA. Distingue propuestas técnicas de aprobaciones institucionales, señala qué impide un DDL seguro y propone una secuencia de implementación verificable.

No se generan DDL, migraciones, políticas RLS, datos semilla ni código. No se despliegan ni instalan servicios. No se modifican la arquitectura rectora ni documentos de Fase 1 o Fase 2. No se usan datos sanitarios reales. Las recomendaciones de este paquete no cambian el estado `Pendiente` de las decisiones registradas.

## 2. Diagnóstico del repositorio

| Verificación | Resultado |
|---|---|
| Referencia remota actual | `origin/main` se actualizó desde GitHub a `ab61519a2b18b3383e785355229742bf701e77b6`, el commit de integración Fase 2 indicado. |
| Relación con integración Fase 2 | El commit `ab61519a2b18b3383e785355229742bf701e77b6` es antecesor de `origin/main`. |
| Worktree usado | `work/sigta-fase2-diseno`, limpio antes de crear la rama. |
| Rama creada | `feature/sigta-fase3-preparacion`, desde `origin/main`; HEAD inicial `ab61519a2b18b3383e785355229742bf701e77b6`. |
| Worktree principal `work/sigta` | Se encontraba en `main` (`ffe64c9`) con `ARQUITECTURA_SIGTA.md` y `README.md` modificados y scaffold sin seguimiento. Se preservó sin operar sobre él. |
| Código existente | Scaffold React 19, TypeScript, Vite, cliente Supabase y landing; no se observó API de dominio, módulo clínico, migración SQL ni implementación de Storage/RLS. |
| Supabase local | `supabase/config.jsonc` es configuración CLI local; `db.major_version` vale 17 y hay valores locales de Auth/Storage. No configura producción. |
| Infraestructura | Hay guías, pero no Compose self-hosted productivo en el repositorio. `backend/api-sigta` contiene guía, no servicio implementado. |

La guía/configuración local permite preparar pruebas futuras, pero no es evidencia de instalación, disponibilidad de servidor o decisión productiva. En particular, `auth.enable_signup: true`, `minimum_password_length: 6`, MFA TOTP/phone deshabilitado, `storage.file_size_limit: 50MiB` y URLs locales no deben copiarse automáticamente a un ambiente compartido o productivo. Deben sustituirse por políticas aprobadas y valores propios del entorno.

## 3. Estado de decisiones

### Propuestas técnicas de este paquete

- Evaluar como combinación inicial de `api-sigta`: Node.js 24 LTS, TypeScript y Fastify 5, API modular en un servicio, con RPC/PostgREST y JWT original de usuario para la ruta ordinaria.
- Usar PostgreSQL 17 como objetivo inicial de compatibilidad con el Compose oficial self-hosted consultado (`self-hosted/v0.8.6`), alineado con `db.major_version: 17` local; fijar el tag e imagen exactos mediante ADR al implementar.
- Resolver la discrepancia de gateway con ADR: la arquitectura rectora nombra Kong; el Compose oficial `self-hosted/v0.8.6` consultado usa Envoy por defecto y conserva Kong como override opcional. No asumir equivalencia ni cambiar el rector en esta tarea.
- Mantener identificadores internos UUID; no exigir DNI como PK ni como requisito universal; prevenir duplicados con identificadores verificables cuando existan, búsqueda de candidatos y resolución humana trazable.
- Aplicar mínimo privilegio desde la primera tabla expuesta: Auth identifica, API valida el actor y el dominio, PostgreSQL constraints/transacciones/RLS y grants limitan operaciones; ningún rol administrativo obtiene acceso clínico por defecto.
- Mantener buckets privados; guardar bytes en Storage y metadatos/vínculos en PostgreSQL; autorizar cada carga/consulta/descarga y no persistir URL firmadas como permiso.

### Decisiones que continúan pendientes

Se mantienen pendientes, entre otras, ARQ-D-01…D-21, F2-D-01…F2-D-21 y T-01…T-11. Los bloqueos inmediatos son el ámbito de pacientes, roles y alcance por sede, datos de identificación, retención, comunicación, relación documental, cuenta/entorno, conexión de la API, stack exacto, secretos y recuperación. Las propuestas se vinculan con los registros originales en los documentos 2 y 6.

## 4. Recomendación para el primer corte

El primer corte de implementación debe limitarse a estructura institucional, perfiles/roles/asignaciones y una auditoría administrativa mínima, con pruebas sintéticas y sin datos clínicos. La aprobación de roles, altas/bajas, alcance institucional y MFA/SSO precede a Auth operativo. No habilitar lectura de pacientes ni exponer tablas de negocio hasta cerrar la propiedad/visibilidad de pacientes y probar RLS.

La recomendación de secuencia detallada está en [`PLAN_IMPLEMENTACION_BASE_DATOS.md`](PLAN_IMPLEMENTACION_BASE_DATOS.md). Las dependencias bloqueantes están en [`BLOQUEOS_Y_DEPENDENCIAS.md`](BLOQUEOS_Y_DEPENDENCIAS.md).

## 5. Próximo paso de gobernanza

El responsable del proyecto debe revisar el paquete, registrar aprobación o rechazo de cada alternativa institucional y designar responsables de decisión. El equipo técnico puede convertir las decisiones aprobadas en ADR y especificación lógica/física revisable. La aprobación de este paquete, por sí sola, no habilita SQL: la autorización de implementación debe ser expresa y posterior.

## 6. Validación y límites

- Se leyeron `ARQUITECTURA_SIGTA.md`, `README.md`, `docs/FASE_2_PLAN.md` y los seis documentos de `docs/fase-2/`.
- Se inspeccionaron archivos de código, configuración y carpetas de Supabase, frontend, backend e infraestructura existentes.
- Se verificó la rama remota por GitHub y se actualizó `origin/main`; se preservó el worktree `work/sigta` con sus cambios locales.
- Se consultaron documentación oficial vigente de Supabase self-hosted, el tag `self-hosted/v0.8.6`, versiones soportadas de PostgreSQL, Node.js y documentación de Fastify. Las versiones son referencias de consulta, no pins definitivos.
- No se ejecutaron instalaciones, Docker, bases de datos, pruebas de aplicación ni despliegues.
- No se crearon archivos SQL ni se modificó código, configuración rectora, Fase 1, Fase 2, infraestructura o `main`.
- No se hizo commit, push, PR ni merge.

## Referencias técnicas consultadas

- [Supabase self-hosting con Docker](https://supabase.com/docs/guides/self-hosting/docker) y [tag Compose `self-hosted/v0.8.6`](https://github.com/supabase/supabase/tree/self-hosted/v0.8.6/docker).
- [Compose del tag `v0.8.6`](https://github.com/supabase/supabase/blob/self-hosted/v0.8.6/docker/docker-compose.yml), [changelog](https://github.com/supabase/supabase/blob/self-hosted/v0.8.6/docker/CHANGELOG.md) y [versiones de imágenes](https://github.com/supabase/supabase/blob/self-hosted/v0.8.6/docker/versions.md).
- [Política de versiones PostgreSQL](https://www.postgresql.org/support/versioning/).
- [Calendario de versiones Node.js](https://nodejs.org/en/about/previous-releases) y [Fastify v5](https://fastify.dev/docs/v5.7.x/Guides/Migration-Guide-V5/).
- [Validación y serialización de Fastify](https://fastify.dev/docs/v5.7.x/Reference/Validation-and-Serialization/).
