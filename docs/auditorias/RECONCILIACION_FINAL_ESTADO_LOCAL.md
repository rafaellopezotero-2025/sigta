# SIGTA — Reconciliación final del estado local antes del desarrollo

## Alcance y método

Auditoría de solo lectura de los cuatro worktrees locales y de las referencias remotas ya almacenadas localmente. No se ejecutaron consultas de red, instalaciones, pruebas, SQL, migraciones, despliegues ni cambios de archivos, ramas o staging.

**Referencia de recuperación:** `e985dfaebbadf839c83b5f7e66f874b722a51c46`  
**Referencia local almacenada de `origin/main`:** `ab61519a2b18b3383e785355229742bf701e77b6`  
**Referencia local almacenada de `origin/feature/sigta-fase3-preparacion`:** `e985dfaebbadf839c83b5f7e66f874b722a51c46`

La referencia de recuperación está seis commits por delante de `origin/main`, con `origin/main` como antecesor. No se actualizaron estas referencias durante esta auditoría.

## 1. Estado de los worktrees

| Ruta | Rama/modo | HEAD | Estado observado |
|---|---|---|---|
| `work/sigta` | `main` | `ffe64c9b58d0ab86dc2126c7e80509a96fbfc847` | `ARQUITECTURA_SIGTA.md` y `README.md` modificados; scaffold de 35 archivos sin seguimiento. La rama está seis commits detrás de `origin/main`. |
| `work/sigta-fase2-diseno` | `feature/sigta-fase3-preparacion` | `70e056cfa3eebe51027d0a83778e31b75850f9a7` | Seis documentos de Fase 3.0 modificados; directorios de Fases 3.1, 3.2 y 3.3 sin seguimiento. La rama local muestra `origin/main` como upstream y está un commit adelante de esa referencia; no sigue la referencia remota de Fase 3. |
| `work/sigta-integracion-fase1-1` | `integration/sigta-fase1-1` | `8feef41fb02b014e3a318cb6c20bcad600b558ca` | Limpio y al día con su referencia local `origin/integration/sigta-fase1-1`. |
| `work/sigta-recuperacion` | Detached | `e985dfaebbadf839c83b5f7e66f874b722a51c46` | Limpio; basado en la punta recuperada de `feature/sigta-fase3-preparacion`. Contiene el informe anterior de auditoría. |

Todos los worktrees quedaron sin cambios tras la inspección; no había cambios staged.

## 2. Reconciliación de documentos de Fase 3

| Conjunto | Archivos | Estado y diferencia frente a recuperación | Preservación | Bloqueo para el inicio técnico acotado |
|---|---|---|---|---|
| Fase 3.0 | `BLOQUEOS_Y_DEPENDENCIAS.md`, `DECISIONES_INSTITUCIONALES_PROPUESTAS.md`, `DECISIONES_TECNICAS_PROPUESTAS.md`, `INFORME_PREPARACION_FASE_3.md`, `MATRIZ_ROLES_PERMISOS_PROPUESTA.md`, `PLAN_IMPLEMENTACION_BASE_DATOS.md` | Seis modificaciones locales; diff total frente al HEAD local: 87 inserciones y 66 eliminaciones. Las versiones locales difieren de las publicadas en la referencia de recuperación. Incluyen refinamientos de trazabilidad F2-T, bloqueos y condiciones verificables de desbloqueo; las recomendaciones siguen siendo propuestas. | Sí; cambios locales no publicados. | No bloquea un shell técnico sin datos ni permisos de negocio. Los temas que describen sí bloquean módulos concretos. |
| Fase 3.1 | `MODELO_CONCEPTUAL_DOMINIO.md`, `DICCIONARIO_ENTIDADES_ATRIBUTOS.md`, `RELACIONES_CARDINALIDADES_INVARIANTES.md`, `MODELO_CONCEPTUAL_SEGURIDAD.md`, `DECISIONES_PENDIENTES_MODELO_DATOS.md` | Cinco documentos locales sin seguimiento; ninguno existe en el árbol de la referencia de recuperación. | Sí; no hay copia publicada verificada. | No bloquea login aislado; condiciona modelo y funcionalidades de dominio. |
| Fase 3.2 | `MODELO_LOGICO_DATOS.md`, `DICCIONARIO_DATOS.md`, `DISEÑO_SEGURIDAD_RLS.md`, `DISEÑO_INTEGRIDAD_CONCURRENCIA_AUDITORIA.md`, `INFORME_REVISION_FASE_3_2.md` | Los cinco contenidos locales coinciden exactamente con los blobs de la referencia de recuperación. | Conservar el worktree; no es necesario volver a publicar estas versiones. | No bloquea el shell. Es referencia para futuras decisiones de persistencia, RLS y transacciones. |
| Fase 3.3 | `REGISTRO_CONSOLIDADO_DECISIONES_PENDIENTES.md`, `MATRIZ_IMPACTO_Y_BLOQUEOS.md`, `INSTRUMENTO_VALIDACION_INSTITUCIONAL.md`, `INFORME_PREPARACION_FASE_3_3.md` | Cuatro documentos locales sin seguimiento; ninguno existe en el árbol de la referencia de recuperación. | Sí; no hay copia publicada verificada. | No bloquea el shell técnico; las decisiones registradas bloquean funcionalidades según dominio. |

El ZIP `docs/fase-3-2/SIGTA_FASE_3_2_REVISION.zip` existe en la referencia de recuperación. Una auditoría anterior advirtió que podría preceder a correcciones posteriores; no se extrajo ni verificó en esta revisión, así que no se lo considera copia vigente comprobada de los cinco documentos.

## 3. Cambios locales de arquitectura y README

En `work/sigta`:

- `ARQUITECTURA_SIGTA.md`: seis cambios de contenido (12 líneas afectadas) que actualizan encabezados y sustituyen contexto circunstancial de revisión por descripciones permanentes; también precisa el estado no validado de una posible fuente de localidades y normaliza «restricciones de exclusión».
- `README.md`: agrega información de estado del proyecto, requisitos, comandos y enlaces documentales frente a la versión publicada en el HEAD local.

Ambos cambios deben preservarse. No son necesarios para arrancar el desarrollo desde la referencia de recuperación, que ya contiene las versiones publicadas.

## 4. Scaffold publicado en main

Los 35 archivos sin seguimiento en `work/sigta` coinciden por blob Git con los 35 archivos de `origin/main` almacenado localmente y con los de `work/sigta-recuperacion`. El scaffold está versionado en la base de recuperación; no debe copiarse ni agregarse de nuevo desde el worktree `main`.

## 5. Bloqueos por alcance

| Pendiente | Clasificación | Alcance afectado |
|---|---|---|
| Identidad compartida, propiedad de pacientes y acceso intersede (incluye F2-D-15 y decisiones rectoras relacionadas) | **Bloqueante para un módulo específico** | Modelo de paciente, ownership, deduplicación, búsqueda y RLS. Identidad compartida no habilita lectura clínica intersede. |
| Roles, asignaciones y ciclo de cuentas (incluye F2-D-02/03 y decisiones rectoras relacionadas) | **Bloqueante para un módulo específico** | Autorización de negocio y habilitación segura de usuarios reales. |
| Retención, custodia y auditoría clínica/documental | **Bloqueante para un módulo específico** | Historia clínica, evoluciones, Storage, conservación, auditoría y purga. |
| Reglas clínicas | **Bloqueante para un módulo específico** | Registro, rectificación y consulta de datos clínicos. |
| Reglas de agenda, capacidad, cancelación, vencimiento y concurrencia | **Bloqueante para un módulo específico** | Agendas, sesiones, disponibilidad y turnos. |
| Stack de API/gateway, secretos, red y configuración de ambientes | **No bloqueante para el shell local; bloqueante para ambientes compartidos o API productiva** | Despliegues, operaciones sensibles y exposición de datos persistentes. |

No se identifica un bloqueo absoluto para iniciar una entrega técnica local, sintética y sin acceso a datos de negocio. No se deben convertir hipótesis documentales en decisiones institucionales.

## 6. Primera entrega técnica propuesta

**Corte:** autenticación técnica sin autorización de negocio.

- Login, logout y restauración de sesión de Supabase Auth.
- Pantalla protegida vacía que solo distingue sesión autenticada de anónima.
- Cuentas ficticias de desarrollo; sin personas ni pacientes reales.
- Sin roles, perfiles institucionales, pacientes, clínica, agendas ni documentos.
- Recursos de negocio inexistentes o denegados por defecto.
- Pruebas del flujo de sesión y del acceso anónimo a la pantalla protegida.
- Sin Supabase Cloud; el ambiente local/self-hosted requerirá su configuración y autorización propias.

Archivos candidatos del scaffold: `apps/web/src/shared/lib/supabase.ts`, `apps/web/src/shared/lib/env.ts`, `apps/web/src/router.tsx`, `apps/web/src/app/AppLayout.tsx` y un módulo nuevo de autenticación bajo `apps/web/src/features/`. El alcance no requiere una tabla de perfil de negocio ni migración si se mantiene limitado a autenticación.

## 7. Base de desarrollo y riesgos

La base recomendada es `work/sigta-recuperacion`, HEAD `e985dfaebbadf839c83b5f7e66f874b722a51c46`: limpia, con el scaffold y el informe de auditoría. Está detached; antes de implementar se necesita una rama de trabajo autorizada desde ese commit.

Riesgos a evitar:

1. Descartar cambios de Fase 3.0, 3.1 o 3.3 perdería trabajo local no publicado.
2. Copiar el scaffold desde `work/sigta` duplicaría archivos ya versionados en recuperación.
3. Desarrollar sobre `work/sigta-fase2-diseno` sin reconciliar su upstream podría mezclar cambios locales con una base distinta de la referencia publicada.
4. Tratar el ZIP como vigente sin verificarlo podría compartir un paquete desactualizado.

## 8. Dictamen

- **Preservar:** los cambios locales de arquitectura/README en `work/sigta`, las seis modificaciones de Fase 3.0 y los documentos locales de Fase 3.1/3.3.
- **Ya publicado y comprobado:** scaffold de 35 archivos y cinco documentos de Fase 3.2.
- **No hace falta repetir ahora:** revisión integral del contenido de Fase 3.2; se verificó igualdad exacta de sus cinco blobs.
- **Se puede comenzar:** una entrega local de autenticación técnica sin roles ni datos de negocio.
- **Siguiente tarea concreta:** autorizar una rama de desarrollo desde `e985dfa…` y construir el flujo login/logout con datos ficticios, sesión restaurable y rutas de negocio denegadas.

Esta auditoría no autoriza implementación, creación de ramas ni cambios en los worktrees.

## Evidencia local

Inspecciones ejecutadas: `git worktree list --porcelain`, `git status --short --branch`, `git branch -avv`, `git rev-parse`, `git rev-list --left-right --count`, `git diff --stat`, `git diff --name-status`, `git hash-object --no-filters`, `git cat-file -e` y `git diff --no-index --stat`. No se ejecutaron fetch, pull ni consultas remotas durante esta auditoría.
