# SIGTA — Diseño lógico de seguridad y RLS

**Estado:** propuesta conceptual/lógica; no contiene policies, grants ni código ejecutable.
**Principio:** denegar por defecto; combinar identidad Auth verificada, asignación vigente, ámbito, recurso, operación y finalidad. RLS no sustituye autorización de dominio ni grants mínimos.

## 1. Modelo de identidad y confianza

1. Supabase Auth administra credenciales, sesiones y UUID de `auth.users`. SIGTA vincula ese UUID con `perfiles_usuario`; no replica contraseña ni guarda PHI en `user_metadata` o JWT.
2. El servidor valida firma, issuer, audience, expiración y sujeto UUID del JWT. El actor se obtiene del token verificado, nunca del body, cabecera de aplicación o parámetro que el cliente pueda elegir.
3. Roles institucionales de SIGTA (`roles`) y asignaciones (`usuario_rol_sede`) son datos de negocio. No son los roles PostgreSQL/Supabase `anon`, `authenticated`, `service_role` ni una claim editable.
4. Cada petición sensible vuelve a consultar estado de cuenta, asignación, vigencia y relaciones actuales para que la revocación afecte solicitudes posteriores aunque el JWT no haya expirado.
5. `service_role` puede omitir RLS; jamás se entrega al frontend ni se usa como identidad ordinaria de todas las llamadas de `api-sigta`. Clave publicable identifica el proyecto, no autoriza acceso clínico.
6. Para operaciones ordinarias se prefiere JWT original del usuario hacia RPC acotada/PostgREST. Driver SQL directo requiere decisión T-11, login `NOBYPASSRLS`, contexto solo de transacción, pool limpiado, grants mínimos, prueba de suplantación y ADR. No confiar en conexión global privilegiada para reconstruir el actor.

## 2. Ámbitos y separación administrativa/clínica

Los ámbitos candidatos son organización, establecimiento (si el modelo lo aprueba) y sede. Deben representarse inequívocamente: asignaciones separadas con FK real o discriminador acompañado de FK tipada válida para ese tipo; cada asignación debe tener exactamente un ámbito completo y coherente. Ámbito nulo, incompleto, desconocido o inconsistente siempre produce denegación. La tabla rectora `usuario_rol_sede` expresa solamente asignación de sede y no puede por sí misma representar los otros tipos. El ámbito organizativo real depende de F2-D-01/ARQ-D-15 y el catálogo/autoridad de roles de F2-D-02/ARQ-D-16.

Sin seleccionar jerarquía institucional, se mantienen dos alternativas lógicas: (1) asignaciones separadas por entidad/tipo con FK reales —la actual `usuario_rol_sede` para sede y otra relación tipada solo si se aprueba organización/establecimiento—; o (2) una tabla de asignaciones con FKs explícitas `organizacion_id`, `establecimiento_id` y `sede_id`, con exactamente un ámbito y jerarquía validada. No usar `ambito_id` polimórfico sin FK ni asumir que organización contiene establecimientos. `establecimientos` solo existe si se aprueba ese nivel.

En `usuario_rol_sede`, `sede_id` debe estar presente. Si aparece NULL por incompletitud, la asignación es inválida y se deniega. NULL jamás significa global, “todas las sedes” ni herencia. Si se autoriza un permiso global en el futuro, requerirá una asignación de tipo global explícita, autoridad/aprobación, motivo, vigencia y auditoría; no se hereda por omisión. Hasta aprobar el mecanismo, no hay asignaciones globales. Ámbito desconocido o jerarquía sin resolver también deniega.

La geografía, sede de agenda/turno y vínculo laboral no prueban propiedad del paciente ni relación asistencial.

F2-D-15 mantiene sin resolver si la identidad/registro del paciente pertenece a institución, establecimiento o sede, o se comparte por relaciones explícitas. Hasta resolverlo:

- no fijar FK ownership ni unicidad global de identificadores civiles;
- no permitir lectura directa ni búsqueda transversal de pacientes por conveniencia;
- las llamadas sobre pacientes deben limitar datos administrativos por propósito y vínculo de operación, con respuesta que no confirme la existencia de registros fuera de ámbito;
- todo recurso clínico exige relación asistencial autorizada específica, además de rol profesional y asignación vigente;
- una atención en sede A no habilita historia previa ni futura en sede B; una derivación requiere proceso y contexto autorizado;
- registros administrativos compartidos no implican que evolución, alergias, cobertura, contacto o documentos sean compartidos.

La autorización clínica debe expresar al menos: actor, paciente/atención/recurso, operación, sede/contexto, vigencia, finalidad y estado pertinente. Los casos de emergencia/break-glass no se habilitan como rol permanente; dependen de procedimiento institucional, motivo, duración, auditoría y revisión posterior.

## 3. Roles conceptuales y menor privilegio

La matriz es un techo para diseño, no aprobación institucional (F2-D-02/ARQ-D-16). “Propio/contextual” requiere asignación y relación verificadas.

| Actor | Gestión administrativa | Pacientes/turnos/recepción | Historia/evoluciones | Documentos | Auditoría |
|---|---|---|---|---|---|
| Administrador técnico/infraestructura | No administra negocio desde infraestructura | Sin acceso funcional rutinario | Denegado | Denegado | Logs técnicos minimizados; contenido solo en incidente aprobado y revisado |
| Administrador institucional | Cuentas/roles/catálogos dentro mandato; sin autoasignación | Datos mínimos necesarios, según ámbito | Denegado por defecto | Denegado por defecto | Administrativo/operativo dentro del mandato |
| Administrador de sede | Delegación local y recursos permitidos | Operación de sede con datos mínimos | Denegado | Denegado | Eventos locales permitidos |
| Admisión/recepción | Sin administración general de roles | Búsqueda/registro mínimo y agenda/cola de sede autorizada | Denegado | Denegado | Eventos operativos propios permitidos |
| Profesional tratante | Sin administración general | Identificación mínima del paciente atendido y turnos/contexto asignado | Lectura/escritura solo por relación asistencial, propósito y regla clínica; cierre con autoría | Carga/lectura por contexto clínico | Eventos propios pertinentes según política |
| Auditor clínico | Sin mutación de negocio | Datos mínimos dentro de mandato/periodo | Lectura acotada, trazada, nunca escritura | Solo si mandato lo incluye y cada acceso queda registrado | Solo lectura dentro del mandato |
| Paciente/representante futuro | No aplica | Solo autoservicio aprobado tras vínculo verificado; portal MVP sigue pendiente | Sin edición clínica; acceso/copia sujeto a aprobación legal | Solo documentos propios liberados por política | Acceso a historial de accesos si procedimiento lo aprueba |
| Usuario sin asignación vigente | Denegado | Denegado | Denegado | Denegado | Denegado salvo flujo de soporte autenticado permitido |

## 4. Frontera de API, funciones y privilegios

- El navegador usa la clave publicable y el JWT de usuario; nunca contiene `service_role`, contraseña DB, clave de auditoría o secreto de firma.
- `api-sigta` verifica JWT y permisos y genera `request_id`; ignora identificador de actor/rol/sede/finalidad enviado como autoridad por cliente.
- Operaciones de reserva, reprogramación, estados, capacidad, sobreturno, cambios de sesión, alta/modificación clínica y acceso documental se exponen solo como contratos de dominio/API o RPC específicas, con validación dentro de transacción cuando el estado pueda cambiar concurrentemente.
- Deshabilitar DML directo sobre tablas sensibles. Lecturas REST solo para recursos/vistas explícitamente revisados, con columnas allowlist y RLS efectiva; datos clínicos no tienen lectura directa por defecto.
- Grants `anon` mínimos/cero en PII/PHI; `authenticated` solo sobre objetos aprobados; roles internos `NOLOGIN` acotados. RLS habilitada y, donde corresponda, forzada; revisar owner, vistas invoker/definer y funciones `SECURITY DEFINER`.
- Función privilegiada: owner no superuser, `search_path` fijo, parámetros tipados/validados, EXECUTE mínimo, sin acceso general, política explícita y tests negativos. No usar `SECURITY DEFINER` para saltar autorización.
- La tabla/operación de auditoría tendrá escritor separado y limitado a insertar campos de allowlist. No recibe lectura clínica ni permiso de actualizar/borrar. La implementación de registro post-rollback es T-06 y debe verificarse.

## 5. Matriz conceptual RLS por tabla

“API” significa política de dominio antes de leer/escribir y acceso a DB/RPC controlado; RLS complementa esa frontera. Las políticas concretas se redactarán con la migración y pruebas por rol una vez cerradas decisiones de ámbito.

| Tabla/agregado | SELECT | INSERT | UPDATE | DELETE | Regla/pendiente |
|---|---|---|---|---|---|
| `perfiles_usuario` | usuario propio; administrador limitado | provisionamiento confiable | usuario propio solo columnas permitidas; cambios administrativos por flujo | denegado; desactivar | Auth/estado actual; no exponer atributos laborales extra |
| `roles`, `usuario_rol_sede` | usuario ve asignaciones propias acotadas; administradores autorizados | solo administrador/servicio autorizado para sede explícita | revocación/vigencia por flujo auditado | denegado | F2-D-02/03; `sede_id NULL` invalida y deniega, nunca implica global; organización/establecimiento requieren modelo tipado y decisión F2-D-01/ARQ-D-15 |
| Asignación organización/establecimiento (alternativa) | Solo responsable autorizado en jerarquía aprobada | Solo flujo específico con FK tipada | Cambio/revocación auditados | denegado | No hay tabla ni ámbito global seleccionado; no agregar `ambito_tipo/ambito_id` polimórfico |
| organización, sedes, consultorios | ámbitos autorizados y campos mínimos | gestor de catálogo | gestor autorizado | denegado; desactivar | jerarquía F2-D-01 |
| geografía/especialidades/`tipos_consulta` | lectura de referencia mínima; exponer solo etiquetas operativas aprobadas | mantenimiento autorizado | mantenimiento controlado | denegado; inactivar | Fuentes F2-D-06/07 pendientes; tipo de consulta puede revelar salud y no equivale a diagnóstico |
| `pacientes` | vista/API con proyección administrativa contextual y sin enumeración | alta autorizada con campos mínimos | campos permitidos por rol, con auditoría | denegado | Ownership/RLS bloqueados por F2-D-15; no crear policy “sede => paciente” |
| contactos/coberturas/domicilios/identificadores | subset administrativo autorizado y separado | operación autorizada | cambios auditados por campos | denegado | Sensibilidad alta; finalidades/minimización F2-D-04/08/09/15/19 |
| profesionales/asociaciones | administración y contexto profesional necesario | administrador/flujo de personal | cambio autorizado y trazable | denegado | Fuentes de habilitación y sede F2-D-05/06/17 |
| `agendas`, bloques, excepciones, sesiones, `bloqueos_recursos` | lectura de disponibilidad/campos operativos por sede autorizada | solo función de dominio | mutaciones por API/RPC; sesión con reservas no se edita in-place | denegado; cancelar con historia | F2-D-13/14; exclusión y locks transaccionales; validar recurso/sede/agenda de forma cruzada |
| `turnos`, `claves_idempotencia` | actor/rol en ámbito y columnas mínimas; datos propios futuros sujetos a decisión | solo reserva/reprogramación autorizada | solo transición por función | denegado | Revalidar capacidad, estado, paciente y versión; no permitir `UPDATE estado` |
| `turno_estado_historial`, `usos_sobreturno` | rol operativo/auditor acotado sin exceso de PII | solo función de dominio | denegado | denegado | Append-only; motivo/actor/request id |
| `recepciones` | recepción de sede, profesional solo cola pertinente | rol recepción/transición permitida | hitos operativos permitidos; estados del turno solo vía historial/transición | denegado | Registro principal único por turno; sin diagnóstico, evolución ni motivo clínico |
| `eventos_recepcion` (propuesta condicional) | actores autorizados a la recepción/sede, campos mínimos | solo API/RPC de recepción autorizada | append-only; corrección por evento compensatorio auditado | denegado | 1:N solo si se aprueba; no duplica transiciones de `turno_estado_historial`; `request_id`, actor e instante requeridos |
| `atenciones`, `evoluciones`, adendas y entidades clínicas rectoras | relación asistencial/propósito vigente; auditor solo mandato | profesional/operación clínica aprobada | borrador propio antes de cierre; luego adenda | denegado | Esquema clínico no expuesto a REST sin vista/RPC de propósito; F2-D-18/19 |
| `documentos_clinicos` y Storage | permisos sobre paciente y evento relacionado; listar/preview/descarga se distinguen | carga autorizada y metadatos coherentes | nueva versión por flujo, no overwrite | denegado en UI; disposición por proceso aprobado | F2-D-16/10; bucket privado y path no autorizante |
| `eventos_auditoria` | seguridad/custodio/auditor en mandato; sin payload | escritor de auditoría | denegado | denegado | Retención y lectores F2-D-11 |
| `eventos_acceso_clinico` | custodios/auditor autorizado; lectura también deja trazabilidad | escritor de acceso | denegado | denegado | Distingue `lista`, `detalle`, `consulta`, preview, emisión URL, descarga, exportación |
| `notificaciones`/outbox, si se aprueba | worker y operación de soporte restringidos | función transaccional | worker actualiza entrega/reintentos | no borrar eventos de entrega | No ampliar alcance sin F2-D-09 y aprobación del flujo rector |

## 6. Control de escalamiento y acceso cruzado

- Nunca aceptar `actor_id`, `rol`, `sede_id`, `organizacion_id`, `paciente_id` autorizado ni `request_id` como prueba de permiso; cada referencia es objeto a autorizar, no identidad.
- `usuario_rol_sede.sede_id IS NULL`, ámbito no reconocido, FK huérfana o jerarquía sin resolver nunca se interpreta como acceso global: denegar y registrar conforme a política. La herencia de organización a sedes requeriría decisión y regla explícita de propagación, precedencia y revocación.
- Impedir que un usuario se otorgue rol, cambie su ámbito, active una asignación global o modifique el aprobador. Cambios de roles requieren actor delegado y auditoría.
- Verificar ownership/relación del paciente en servidor y base bajo la misma autoridad que realiza la consulta; aplicar autorización a listas, búsqueda, conteos, exports, Storage y errores para evitar inferencia de existencia.
- Cambiar de sede o rol no conserva permisos en caché: invalidar cachés de autorización o usar TTL mínimo y revalidar escrituras sensibles.
- No tomar `sede_id` de la sesión/turno como sustituto de la relación clínica. Derivación/continuidad intersede necesita vínculo explícito, destino, propósito y autorización independiente.
- Aislar de manera equivalente frontend, API, workers, operador de host y Studio. Admin técnico no hereda rol de negocio ni lectura clínica normal.
- No persistir URL firmada como permiso; duración corta, no logging del token URL y autorización antes de emisión. Auditar emisión y transferencia por separado si Storage ofrece evidencia verificable.

## 7. Auditoría y denegaciones

La API genera un `request_id` único y lo propaga a RPC, auditoría y logs. Un rechazo de dominio esperado debe ser respuesta tipada que permita confirmar el evento de denegación sin lanzar excepción que revierta ese evento. Si hay rollback/error técnico, la API captura y clasifica el resultado; tras rollback registra evento técnico en transacción/canal restringido separado si la política lo exige. Distinguir `denegado` de `error_técnico`; no atribuir la persistencia de auditoría a Kong/PostgREST sin implementación y prueba. No incluir contenido clínico, token, secreto, texto SQL ni valores sensibles en el log. Si el sink no está disponible, indicar fallo de auditabilidad y aplicar fail-closed a operaciones cuya auditoría durable sea obligatoria según rector/T-06/T-10.

## 8. Verificación requerida antes de exposición

Probar directamente API/RPC/PostgREST/Storage, sin UI, como `anon`, usuario sin rol, rol vencido/revocado, recepción de otra sede, profesional sin relación, profesional con relación, administrador institucional, auditor fuera de mandato y service key solo en pruebas controladas. Casos negativos: enumeración por UUID, filtros/conteos, acceso intersede, modificación de paciente, cambios de `user_rol_sede`, `UPDATE estado`, URL ajena, tabla no listada, vista/función con owner privilegiado, conexión pool contaminada y JWT manipulado. Revisar grants además de RLS y asegurar toda tabla expuesta tiene política y prueba.

Decisiones bloqueantes: F2-D-01/02/03/04/09/10/11/15/16/17/18/19; ARQ-D-15/16/17/19/20/21; T-01/02/04/06/08/10/11. Esta propuesta no crea políticas implementables.
