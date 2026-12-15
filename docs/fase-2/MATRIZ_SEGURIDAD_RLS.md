# SIGTA — Matriz de seguridad y RLS

**Estado:** diseño propuesto, no implementado. Las decisiones institucionales pendientes prevalecen.

## 1. Reglas de autorización

- Denegar por defecto; combinar privilegios SQL mínimos con RLS. RLS no reemplaza grants, autenticación, autorización de dominio ni validación de entrada.
- Resolver el usuario desde el JWT verificado y contrastar asignaciones activas en servidor/base. No confiar en rol, sede o `user_metadata` enviados por el navegador.
- No confundir los roles/claims del modelo Supabase (`anon`, `authenticated`, `service_role`) con las credenciales/login roles propios de PostgreSQL que usa el servidor para conexiones.
- `anon` representa solicitudes sin usuario autenticado y recibe solo privilegios públicos mínimos (para SIGTA, denegar datos personales/clínicos por defecto). `authenticated` se selecciona a partir de JWT de usuario verificado y RLS usa el subject/`auth.uid()` para evaluar alcance. Los nombres de rol JWT se mapean a roles PostgreSQL configurados por Supabase; no son roles institucionales SIGTA.
- `service_role` es una credencial/token de Supabase de alta confianza asociada a privilegio que puede omitir RLS. Nunca llega al cliente y no se usa como credencial de todas las operaciones ordinarias de `api-sigta`; su uso excepcional requiere endpoint separado, operación acotada, autorización explícita y auditoría.
- Toda consulta y mutación se limita a las sedes/organizaciones autorizadas para el usuario. El ámbito de propiedad de pacientes queda bloqueado por F2-D-15.
- Las políticas por tabla se diseñan junto con la tabla y sus pruebas, antes de exponerla por API.

## 2. Matriz funcional inicial

La matriz describe intención, no concede permisos hasta aprobación de roles y políticas institucionales.

| Rol/actor funcional del rector | Perfiles y asignaciones | Pacientes | Catálogos | Escritura clínica | Administración |
|---|---|---|---|---|---|
| Administrador institucional | Gestiona usuarios/roles/sedes dentro de su ámbito aprobado | Acceso administrativo mínimo; sin privilegio clínico implícito | Mantiene catálogos autorizados | No implícito | Operación institucional auditada |
| Admisión/recepción | Perfil propio y contexto de sede | Datos administrativos estrictamente necesarios | Lectura de catálogos operativos | Sin lectura/escritura de evoluciones | Recepción/sala de espera según alcance aprobado |
| Profesional tratante | Perfil/asignación vigente | Solo pacientes con relación asistencial autorizada | Lectura necesaria | Escritura de su atención, autoría y cierre trazables | Sin administración global |
| Auditor clínico | Identidad/rol mínimos y eventos autorizados | Solo expediente dentro del mandato; no búsqueda clínica abierta | Lectura limitada | Sin mutación clínica | Acceso de auditoría con alcance y retención aprobados |
| Paciente/representante futuro | Cuenta/vínculo solo tras decisión y verificación institucional | Solo datos propios autorizados; portal no forma parte del MVP aprobado | Sin acceso a catálogos administrativos | Sin escritura clínica | Sin administración |
| Operador de infraestructura | Identidad nominal para operación separada; no implica rol clínico en la app | Sin lectura rutinaria | Sin administración funcional desde la aplicación | Denegado | Host/servicios fuera de UI, por procedimiento operativo controlado |

Los nombres finales y el alcance de cada rol deben coincidir con la matriz del documento rector y decisiones institucionales; el acceso de paciente/representante sigue pendiente y no se habilita por esta propuesta. Un usuario sin asignación activa es un caso de denegación que debe probarse, no un rol funcional adicional.

## 3. Aplicación RLS por agregado

| Agregado | Control de lectura | Control de escritura |
|---|---|---|
| Perfil | `user_id` igual a identidad verificada; campos sensibles mínimos | Usuario solo actualiza campos permitidos; administración de estado/roles por flujo privilegiado auditado |
| Roles y usuario-rol-sede | Visible según funciones de administración en ámbito | Solo servicio de dominio autorizado; impedir autoasignación y escalamiento |
| Establecimiento/sede/consultorio | Sedes relacionadas con asignación activa | Administración institucional autorizada; conservar FK y estado |
| Paciente | Exigir relación asistencial/operativa legítima y ámbito aprobado | Mutaciones mediante API, campos permitidos y auditoría; impedir enumeración transversal |
| Profesional/especialidad | Datos profesionales necesarios al ámbito | Cambios administrativos controlados y auditados |
| Catálogos territoriales/cobertura | Lectura general autenticada según necesidad | Solo mantenimiento privilegiado; catálogos de referencia versionados |
| Datos clínicos futuros | Relación con paciente, atención, autoría, sede y propósito autorizado | API transaccional; inmutabilidad/historial conforme a arquitectura; no borrado ordinario |
| Storage futuro | Autorización equivalente a metadatos y recurso clínico | Subida/descarga por operación autorizada; objetos privados, rutas no confiables |

Las expresiones concretas de policy requieren validar claims, helper functions, esquema y roles SQL. No se afirma que políticas existan hoy.

## 4. Conexión de `api-sigta` a PostgreSQL

### Flujo recomendado por usuario

1. El usuario se autentica en Supabase Auth y recibe access JWT. El cliente lo envía en `Authorization: Bearer`; no manda identidad, rol, sede ni `request_id` como autoridad.
2. `api-sigta` verifica criptográficamente JWT (firma/JWKS o mecanismo compatible con la configuración self-hosted), `iss`, `aud`, `exp`, `nbf` si aplica y claims esperados; verifica que el subject sea UUID y que la cuenta/rol/asignación sigan activos en datos del servidor.
3. La API determina actor por `sub`, luego consulta asignaciones `usuario_rol_sede` vigentes y relaciones asistenciales actuales. La autorización específica combina rol permitido, sede/organización, paciente/recurso, operación y propósito. Claims de rol editables o guardados en `user_metadata` no conceden permisos.
4. Para operaciones ordinarias por usuario, se recomienda llamar RPC de dominio a través de PostgREST/Supabase con el JWT original del usuario (y la clave pública/anon de cliente como identificador del proyecto, nunca como autorización suficiente). PostgREST establece el contexto `authenticated`; PostgreSQL aplica grants + RLS. La RPC vuelve a validar invariantes y autorización sensible bajo transacción/locks.
5. `api-sigta` valida respuesta y serializa solo campos permitidos. `request_id` nace en middleware del servidor, se propaga a RPC y auditoría; se ignora/reemplaza cualquier valor proporcionado por cliente.

### Roles y credenciales diferenciados

| Identidad/credencial | Uso | Restricciones propuestas |
|---|---|---|
| JWT usuario + rol Supabase `authenticated` | RPC/lecturas por usuario | Claims validados; RLS activa; permisos determinados por rol SIGTA y alcance vigente en tablas. |
| Rol Supabase `anon` / publishable key | Inicializar cliente/API pública sin identidad | La publishable key no es secreto ni concede por sí misma lectura clínica; grants de `anon` mínimos/cero para datos personales y clínicos. |
| Supabase `service_role` JWT/key | Operaciones que deliberadamente requieren bypass RLS | Evitar en ruta normal. Solo servidor aislado, alcance acotado, verificación completa de autorización, logging, revisión y rotación; no asumir protección RLS. |
| SQL login `sigta_api_login` (propuesta) | Solo si una operación necesita conexión PostgreSQL directa desde API | `LOGIN`, no superuser, `NOBYPASSRLS`, sin ownership; `CONNECT` solo a DB necesaria; sin DML amplio; acceso de red solo desde API. No se crea en esta fase. |
| SQL rol `sigta_api_executor` (propuesta, `NOLOGIN`) | Conjunto mínimo de grants para invocar funciones de dominio seleccionadas | Sin `BYPASSRLS`; ejecutar solo RPC revisadas; no `CREATE`, ownership ni acceso indiscriminado a esquemas clínicos. |
| SQL rol `sigta_audit_writer` (propuesta, `NOLOGIN`) | Inserción de evento técnico posterior a rollback, mediante función estrecha | Solo ejecutar una rutina de inserción validada o insertar columnas allowlist; sin leer/actualizar/borrar eventos ni datos clínicos. |

Los roles SQL son entidades de autorización del servidor PostgreSQL. Los nombres `anon`/`authenticated`/`service_role` forman parte del modelo Supabase/JWT y mapeo de Postgres; no equivalen a roles de negocio SIGTA ni a una contraseña de conexión. La credencial `service_role` no debe confundirse con un SQL login de API con `NOBYPASSRLS`.

### Alternativas de conexión directa

- **Preferida:** la API reenvía el JWT de usuario a RPC aprobadas en PostgREST; las operaciones transaccionales viven dentro de una función DB acotada. Mantiene el contexto autenticado nativo y evita pool de credencial global.
- **Condicionada:** si se necesita driver PostgreSQL directo por una razón concreta, usar pool privado `sigta_api_login`; tras verificar JWT, abrir transacción y establecer contexto de actor con instrucciones locales a esa transacción (`SET LOCAL ROLE authenticated` y claims requeridos por `auth.uid()`), ejecutar exclusivamente funciones/operaciones autorizadas y cerrar/rollback antes de devolver conexión al pool. Nunca setear contexto de sesión persistente. El login de API es entonces parte de la frontera confiable: un bug/compromiso de API puede falsear contexto; por eso se restringe red, código, grants y pruebas. Verificar compatibilidad exacta de `auth.uid()`/GUCs y role switching con la versión fijada antes de adoptar.
- **Privilegio elevado excepcional:** usar función `SECURITY DEFINER` pequeña con owner no superuser, `search_path` fijo, parámetros validados, autorización propia y grants de ejecución estrechos, o credencial/servicio administrativo aislado. No conceder `service_role` a todo el backend por comodidad. Cada bypass debe tener ADR y prueba negativa de escalamiento.

`api-sigta` no es un proxy ciego: operaciones permitidas se enumeran por contrato; parámetros y resultado se validan; permisos se comprueban en servidor y se revalidan en DB cuando dependen de estado mutable. PostgreSQL garantiza integridad/atomicidad y RLS restringe filas para contexto autenticado; la API valida JWT, aplica política de negocio/orquestación y protege secretos; ninguna capa reemplaza a las otras. DB no se expone a Internet y el frontend no recibe credenciales SQL.

## 5. Supabase Auth y JWT

Validar firma, issuer, audience, expiración y claims mediante configuración compatible con self-hosted. La API verifica identidad y traduce claims a principal interno; no autoriza usando datos editables del perfil del usuario. El identificador Auth debe ser UUID estable. Aplicar rotación y expiración de sesiones según decisión de seguridad. Nunca registrar bearer tokens.

Para integración JS del cliente se evaluará `getClaims()`/validación local del JWT con JWKS donde aplique; las llamadas de privilegio se verifican en el servidor y la lógica de negocio no depende exclusivamente del cliente.

## 6. Auditoría y errores

- Registrar actor, acción, recurso, ámbito, instante, resultado, `request_id` y cambios permitidos, con minimización de datos.
- Operación exitosa: evento de negocio junto con la mutación en la misma transacción; si auditoría obligatoria falla, rollback de la operación. La API registra logs técnicos después del resultado, sin PHI.
- Denegación de autorización de dominio: respuesta tipada sin mutación; guardar evento de denegación por ruta que confirme de forma segura (misma transacción antes de terminar en rechazo esperado). No producir una excepción SQL que revierta el evento deliberadamente.
- Denegación por RLS/grant anterior a la ejecución del RPC: PostgreSQL/PostgREST puede devolver error de permiso o resultado vacío; no se atribuye automáticamente un evento de auditoría a PostgREST. Cuando la solicitud atraviesa `api-sigta`, la API clasifica la respuesta genérica sin inferir si existe una fila, y escribe intento/denegación en transacción de auditoría separada con el mismo `request_id`. Si se permitieran llamadas directas a endpoints sensibles, instrumentar y verificar expresamente su auditoría antes de habilitarlas; no asumirla por configuración del gateway.
- Validación fallida antes de DB: respuesta 4xx; log técnico de validación con `request_id`, código/campo genérico y actor si está autenticado, sin valor de entrada sensible. Registrar evento de negocio solo cuando la política institucional exija auditar ese intento.
- Error durante una transacción/rollback: todo evento de auditoría insertado en esa transacción se revierte también. `api-sigta` captura la excepción y, después de rollback, puede usar conexión/transacción restringida separada para escribir evento técnico de fallo, correlacionado por `request_id`; distingue `denegado` de `error_técnico`.
- PostgreSQL indisponible: no se puede afirmar persistencia DB del evento. La API deniega/falla la operación; escribe log técnico protegido fuera de la transacción fallida si el sink operativo está disponible, alerta y marca explícitamente que auditoría DB no se confirmó. No mantener operación clínica exitosa que requiera auditoría durable.
- Mecanismo independiente de registro indisponible: no reintentar una mutación fallida ni convertirla en éxito. Para mutaciones con auditoría durable obligatoria, fail closed si no puede confirmar auditoría; para fallas ya ocurridas, emitir log operativo protegido/alerta best-effort y registrar pérdida de auditabilidad sin incluir PHI. Cola duradera independiente puede evaluarse luego, pero no se presume en MVP.
- No atribuir auditoría de autorización a Kong, Envoy o PostgREST salvo que se implemente y verifique expresamente.
- Logs no contendrán documentos, historia clínica, tokens, secretos ni contenido de archivos.

## 7. Storage privado

Buckets privados; metadatos de aplicación con propietario/relación a paciente y entidad clínica; validar autorización antes de emitir URL temporal o servir objeto. Limitar tamaño, MIME real, extensiones, nombres y antivirus/proceso de revisión según infraestructura aprobada. Denegar acceso por URL pública; claves de servicio solo en backend. Retención, borrado y tratamiento legal requieren política institucional.

## 8. Pruebas de seguridad obligatorias

- Matriz positiva y negativa por rol, usuario y sede, incluyendo usuario deshabilitado y asignación vencida.
- Pruebas de aislamiento entre sedes/establecimientos y de no enumeración de pacientes.
- Casos de acceso sin JWT, JWT expirado, firma/issuer incorrectos y claims no confiables.
- Verificación de que operaciones privilegiadas no pueden invocarse desde cliente ni eludir controles por grants/RLS.
- Pruebas de que JWT manipulado, identidad/sede en body, llamada directa a RPC y pool reutilizado no permiten suplantar actor ni filtrar contexto de sesión anterior.
- Pruebas de Storage para lectura/escritura cruzada y URLs vencidas.
- Comprobar que rechazos de dominio y errores técnicos preservan correlación `request_id` y no filtran datos sensibles.
- Concurrencia para reservas y cambios de estado cuando se implemente agenda.

## 9. Riesgos y dependencias

No aprobar producción hasta resolver F2-D-15 (ámbito de paciente), matriz institucional de roles, residencia/retención y administración de cuentas. Revisar políticas junto con cada migración; una tabla accesible por API sin política probada es un bloqueo de seguridad.

## 10. Decisiones pendientes de ámbito y documentos

### F2-D-15 — ámbito del paciente

No se elige entre propiedad por institución, establecimiento, sede o paciente compartido por relaciones entre varias sedes. Cada alternativa cambia las filas visibles de `pacientes`, `paciente_contactos`, coberturas y datos clínicos, las claves de deduplicación/fusión, continuidad longitudinal y acceso de profesionales/derivaciones. La política no se puede cerrar hasta resolver el alcance institucional rector (ARQ-D-15) y campos/identificación/deduplicación (ARQ-D-17).

Hasta esa aprobación no se fija la FK de ownership del paciente, la condición de acceso intersede, helper functions/RLS de paciente, criterio de relación asistencial entre organizaciones ni reglas de auditoría de lecturas compartidas. La ubicación del turno/atención indica dónde ocurre la atención; por sí sola no concede ni restringe propiedad/visibilidad del paciente.

### F2-D-16 — documentos con relación clínica

El rector conserva paciente obligatorio y atención opcional. Aún debe decidirse si un documento admite además evolución nullable (relación directa uno-a-uno/uno-a-muchos conforme a cardinalidades acordadas) o relación explícita a uno o varios eventos asistenciales. No se usa FK polimórfica sin integridad referencial. La autorización de Storage debe comprobar el paciente y el evento relacionado, no solo conocer `storage_path`.

Carga, consulta/listado, preview, emisión de URL/descarga y baja generan eventos de acceso/operación con actor, recurso, `request_id` y resultado. Corrección produce versión/reemplazo vinculado y preserva original conforme a política; borrado lógico o físico, legal hold y retención permanecen pendientes (F2-D-10 y ARQ-D-20). Nada de ello está implementado.
