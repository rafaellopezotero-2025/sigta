# SIGTA — Informe de revisión técnica y consolidación de Fase 2

**Fecha:** 13 de diciembre de 2026
**Rama local:** `feature/sigta-fase2-diseno`
**SHA base:** `d8c36fd015f3d5f8192ba807c2181740a244f002`
**HEAD local sincronizado:** `93f662ca1c884d5833d6b5b320a81c8cda1b793e`
**Commit Fase 2 ya publicado:** `93f662ca1c884d5833d6b5b320a81c8cda1b793e`
**Estado:** informe de diseño; no aprobación institucional ni autorización de implementación.

## 1. Objetivo y alcance

Se revisaron los documentos de diseño de Fase 2 frente a `ARQUITECTURA_SIGTA.md` (rector) y `docs/FASE_2_PLAN.md`. Se precisaron autorización y conexión API/PostgreSQL, auditoría transaccional, modelo temporal/concurrente de agenda, ámbito de pacientes, asociación documental y operación self-hosted. No se generó esquema ejecutable ni se implementaron componentes.

## 2. Documentos revisados

- `ARQUITECTURA_SIGTA.md` completo (secciones 1–28).
- `docs/FASE_2_PLAN.md` completo.
- Los cinco documentos existentes de `docs/fase-2/` completos.

## 3. Diagnóstico Git y reconciliación segura

Al inicio, el checkout estaba en `feature/sigta-fase2-diseno`, HEAD `d8c36fd`, igual al `origin/main` local. `git status` mostró cinco documentos existentes de Fase 2 y el informe como no seguidos; no había referencia local `origin/feature/sigta-fase2-diseno`.

El primer `git fetch origin` falló con `Could not resolve host: github.com`. La integración GitHub confirmó que la rama remota apuntaba a `93f662ca`, basada en `d8c36fd`, y que `main` seguía en `d8c36fd`. La comparación individual mostró que los cinco documentos locales contenían las revisiones y diferían de sus versiones remotas; el informe local era nuevo y aún no existía en la rama.

Se guardaron los seis documentos en el stash `ca23a492` como respaldo; se verificó que contenía exactamente esas rutas. Tras concederse acceso de red para esta sesión, `git fetch origin` tuvo éxito. Se avanzó `feature/sigta-fase2-diseno` mediante `git merge --ff-only origin/feature/sigta-fase2-diseno` hasta `93f662ca` y se restauraron las versiones locales revisadas desde el stash. El stash se conserva. La rama local queda sincronizada con la remota antes de estos cambios; la revisión actual queda preparada localmente para revisión, sin publicar.

## 4. Cambios realizados

| Documento | Cambio |
|---|---|
| `DISEÑO_MODELO_DATOS.md` | Alineó nombres/cardinalidades conceptuales con el rector; incorporó dominios de agenda, sesiones, turnos, clínica, documentos y auditoría; fijó criterios de tiempo UTC + zona IANA, DST, medianoche, intervalos, capacidad, expiración, concurrencia e idempotencia; añadió alternativas y bloqueos de F2-D-15/F2-D-16. |
| `MATRIZ_SEGURIDAD_RLS.md` | Diferenció `anon`, `authenticated`, `service_role` y roles/login SQL propios; describió verificación JWT, autorización contextual, RPC/PostgREST recomendada, conexión directa condicionada y operaciones privilegiadas; precisó auditoría de éxitos, rechazos, validaciones, rollback e indisponibilidad; agregó consecuencias RLS de F2-D-15 y controles documentales de F2-D-16. |
| `DISEÑO_INFRAESTRUCTURA.md` | Separó API, gateway, PostgREST, PostgreSQL, Auth, Storage y Studio; documentó JWT/RPC y la ruta restringida de auditoría posterior a rollback; aclaró la diferencia Kong/Envoy por versión y exigió ADR; detalló backups coordinados, cifrado, restauración y ensayos. |
| `DECISIONES_TECNOLOGICAS.md` | Recomendó RPC con JWT de usuario como patrón preferido; documentó condiciones/riesgos de conexión SQL directa, mínimo privilegio y uso excepcional de `service_role`; aclaró responsabilidades de API, RLS y PostgreSQL. |
| `DECISIONES_PENDIENTES.md` | Desambiguó el registro local `D-xx` como `F2-D-xx`, mantuvo pendientes F2-D-15/F2-D-16 y los vinculó a IDs rectores; agregó T-11 para identidad de conexión PostgreSQL y reforzó la validación del gateway por release. |
| `INFORME_REVISION_TECNICA.md` | Nuevo informe de alcance, diagnóstico, cambios, pendientes, riesgos y validaciones. |

## 5. Precisiones de seguridad

El flujo propuesto autentica con Supabase Auth; `api-sigta` valida firma/JWKS, emisor, audiencia, expiración y subject. El actor se deriva del subject, y roles/sedes/relaciones se consultan como asignaciones vigentes; valores de body o metadata editable no conceden acceso.

Para acceso ordinario se recomienda reenviar el JWT de usuario a RPC de dominio en PostgREST, de modo que el contexto `authenticated` y RLS se mantengan por usuario. `service_role` puede omitir RLS y no se propone para la ruta ordinaria. Un driver SQL directo queda condicionado a login dedicado sin superuser ni `BYPASSRLS`, transacción local, contexto derivado de JWT ya verificado, grants mínimos, red privada y pruebas contra la versión self-hosted elegida. La API sigue siendo una frontera confiable y no debe ser un proxy ciego.

Un evento incluido en una transacción que revierte también se revierte. El documento distingue evento de negocio confirmado, denegación tipada, rechazo RLS anterior al RPC, error técnico posterior al rollback, logs operativos y pérdida de DB. Para mutaciones con auditoría durable obligatoria se propone fallar cerrado si no puede confirmarse el registro; logs operativos best-effort no se presentan como auditoría clínica durable.

## 6. Precisiones de agenda y turnos

Las recurrencias usan hora civil de la sede y zona IANA; las sesiones materializadas y plazos son instantes `timestamptz` inequívocos. Se explicitan DST inexistente/ambiguo, sesiones nocturnas y ventanas `[inicio, fin)`. Duración, precedencia de excepciones, feriados y políticas de horarios permanecen configurables tras aprobación.

La disponibilidad solo cuenta pendientes con `reserva_expira_en > clock_timestamp()` evaluado después del lock de sesión. En la misma transacción la API/RPC materializa `expirado`, escribe historial y auditoría y vuelve a contar. El job es auxiliar. Criterio concurrente: N intentos sobre un último cupo deben producir exactamente una reserva exitosa, nunca exceder capacidad; reintentos idempotentes devuelven el resultado previo. Cancelación, reprogramación todo-o-nada, sobreturnos autorizados y cambios ocupados conservan historial y notifican post-commit según política institucional.

## 7. Decisiones pendientes

### Institucionales

- **F2-D-15:** ámbito de identidad/ownership del paciente. Alternativas evaluadas: institución, establecimiento, sede o paciente compartido entre sedes con acceso por relaciones. La elección afecta duplicidad, datos personales, historia longitudinal, profesionales/derivaciones, RLS y auditoría. Depende de ARQ-D-15 (alcance organizativo) y ARQ-D-17 (identificación y duplicados); no se eligió alternativa.
- **F2-D-16:** asociación de documentos con evolución/eventos. Se comparan el vínculo actual a paciente/atención, FK nullable a evolución y relación explícita tipada para múltiples eventos. Integridad, versionado, correcciones, auditoría, retención y eventual purga necesitan decisión y política institucional.
- TTL/estado inicial de turno, duraciones, DST ambiguo, ventanas de cancelación/ausencia, límites de sobreturno, autoridad para cambiar sesiones y comunicación a pacientes.
- Retención y conservación clínica/documental, RPO/RTO, contacto/representación y alcance de roles.

### Técnicas

- Framework y patrón final de despliegue de API; T-11 para uso de RPC/PostgREST frente a conexión SQL directa.
- ADR de Kong/Envoy contrastado con el commit/tag Compose de Supabase que se despliegue; no se cambia el rector ni se considera gateway instalado.
- Versiones de PostgreSQL/stack, secretos, JWT/sesiones, límites de Storage, backups, monitoreo y actualización.
- Semántica exacta de roles/GUCs/RLS en conexión directa y mecanismo separado para errores post-rollback.

## 8. Riesgos que bloquean implementación

- F2-D-15 bloquea ownership, deduplicación/fusión, condiciones de consulta y RLS de pacientes.
- F2-D-16 bloquea FK/cardinalidad definitiva de documentos y su autorización respecto de evolución/eventos.
- Las políticas de retención, firma clínica, acceso/representación y notificaciones no tienen aprobación.
- No se seleccionaron gateway/versiones de producción; compatibilidad de Compose/PostgreSQL y capacidades de roles no se probaron.
- JWT, roles SQL, locks, auditoría secundaria, outbox, Storage, backup/restore y RLS son propuestas sin implementación ni pruebas runtime.
- RPO/RTO, host, claves de cifrado y destino de copias siguen pendientes.

## 9. Recomendación sobre cierre documental

La revisión consolida el diseño para revisión técnica e institucional, pero no permite declarar cerrada/aprobada toda la Fase 2 ni iniciar la implementación sensible. El diseño lógico de alto nivel está mejor preparado para una revisión de decisiones: las alternativas, consecuencias, bloqueos y criterios de verificación están visibles. El diseño físico y migraciones deben esperar el cierre de decisiones pendientes y ADRs aplicables.

## 10. Próxima etapa sugerida

Obtener revisión institucional de F2-D-15/F2-D-16 y de las decisiones rectoras relacionadas; resolver T-01, T-02, T-06, T-09, T-11 mediante ADRs; después preparar una especificación lógica/física por agregado, plan de migraciones y matriz de pruebas sintéticas para aprobación independiente. No generar SQL ni desplegar hasta autorización expresa.

## 11. Validaciones y límites de la revisión

- Diagnóstico Git: el primer `git fetch origin` falló con `Could not resolve host: github.com`; tras habilitarse permiso de red para esta sesión, `git fetch origin` pasó y actualizó `origin/feature/sigta-fase2-diseno` a `93f662ca`. No se cambió DNS ni configuración de seguridad.
- Reconciliación: los cinco documentos locales difieren individualmente de los blobs remotos anteriores; se conservaron y restauraron sobre la rama fast-forward. El informe de revisión es el sexto archivo nuevo.
- `git diff --cached --check` y `git diff --check`: pasaron sin errores; el índice normalizó finales LF y el checkout conserva CRLF por `core.autocrlf`.
- Escaneo: `node scripts/check-secrets.mjs` pasó sin detectar patrones conocidos; se ejecutó directamente, sin `pnpm` ni instalaciones.
- Alcance: los seis cambios preparados están bajo `docs/fase-2/`; no hay SQL ni cambios operativos.

No se instaló nada durante esta revisión, no se ejecutó Docker, no se modificó `ARQUITECTURA_SIGTA.md`, README, manifests, Supabase, backend, infraestructura ni `main`. No hubo commit, push ni PR. Solo se hizo fast-forward local de la rama de trabajo desde el commit remoto ya publicado; no hubo merge hacia `main`. Los documentos siguen siendo propuestas; no hubo cambios de base de datos ni despliegues.
