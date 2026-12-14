# SIGTA — Matriz de seguridad y RLS

**Estado:** diseño propuesto, no implementado. Las decisiones institucionales pendientes prevalecen.

## 1. Reglas de autorización

- Denegar por defecto; combinar privilegios SQL mínimos con RLS. RLS no reemplaza grants, autenticación, autorización de dominio ni validación de entrada.
- Resolver el usuario desde el JWT verificado y contrastar asignaciones activas en servidor/base. No confiar en rol, sede o `user_metadata` enviados por el navegador.
- `service_role` y secretos de servidor nunca llegan al frontend. El backend usa una identidad de servicio restringida y flujos auditables; no se debe asumir que RLS protege llamadas privilegiadas que la omiten.
- Toda consulta y mutación se limita a las sedes/organizaciones autorizadas para el usuario. El ámbito de propiedad de pacientes queda bloqueado por D-15.
- Las políticas por tabla se diseñan junto con la tabla y sus pruebas, antes de exponerla por API.

## 2. Matriz funcional inicial

La matriz describe intención, no concede permisos hasta aprobación de roles y políticas institucionales.

| Rol funcional | Perfiles y asignaciones | Pacientes | Catálogos | Escritura clínica | Administración |
|---|---|---|---|---|---|
| Administrador técnico | Gestiona acceso técnico según procedimiento; sin lectura clínica rutinaria | Denegado por defecto | Administración controlada | Denegado por defecto | Configuración técnica, sin privilegio clínico implícito |
| Administrador institucional | Gestiona usuarios/roles/sedes dentro de su ámbito aprobado | Acceso mínimo requerido | Mantiene catálogos autorizados | No implícito | Operación institucional |
| Recepción | Perfil propio y contexto de sede | Datos administrativos estrictamente necesarios | Lectura de catálogos operativos | Sin lectura/escritura de evoluciones | Recepción/sala de espera según alcance aprobado |
| Profesional | Perfil y especialidades propias | Solo pacientes con relación asistencial autorizada | Lectura necesaria | Escritura clínica de su atención, bajo reglas de autoría | Sin administración global |
| Auditor | Identidad/rol mínimos y eventos autorizados | Sin lectura clínica por defecto | Lectura limitada | Sin mutación clínica | Acceso de auditoría con alcance y retención aprobados |
| Usuario sin asignación activa | Solo estado mínimo de sesión/perfil propio | Denegado | Catálogos públicos internos mínimos, si se aprueba | Denegado | Denegado |

Los nombres finales y el alcance de cada rol deben coincidir con la matriz del documento rector y decisiones institucionales; no crear roles nuevos por esta propuesta.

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

## 4. Supabase Auth y JWT

Validar firma, issuer, audience, expiración y claims mediante configuración compatible con self-hosted. La API verifica identidad y traduce claims a principal interno; no autoriza usando datos editables del perfil del usuario. El identificador Auth debe ser UUID estable. Aplicar rotación y expiración de sesiones según decisión de seguridad. Nunca registrar bearer tokens.

Para integración JS del cliente se evaluará `getClaims()`/validación local del JWT con JWKS donde aplique; las llamadas de privilegio se verifican en el servidor y la lógica de negocio no depende exclusivamente del cliente.

## 5. Auditoría y errores

- Registrar actor, acción, recurso, ámbito, instante, resultado, `request_id` y cambios permitidos, con minimización de datos.
- Rechazo de dominio: devolver resultado tipado y persistir evento de denegación en una transacción que pueda confirmarse sin ejecutar el cambio rechazado.
- Error técnico que revierte una transacción: API captura la excepción y registra el evento técnico mediante transacción separada restringida, correlacionada con el mismo `request_id`; si la base no está disponible, queda sujeto a logs operativos protegidos y alerta.
- No atribuir auditoría de autorización a Kong, Envoy o PostgREST salvo que se implemente y verifique expresamente.
- Logs no contendrán documentos, historia clínica, tokens, secretos ni contenido de archivos.

## 6. Storage privado

Buckets privados; metadatos de aplicación con propietario/relación a paciente y entidad clínica; validar autorización antes de emitir URL temporal o servir objeto. Limitar tamaño, MIME real, extensiones, nombres y antivirus/proceso de revisión según infraestructura aprobada. Denegar acceso por URL pública; claves de servicio solo en backend. Retención, borrado y tratamiento legal requieren política institucional.

## 7. Pruebas de seguridad obligatorias

- Matriz positiva y negativa por rol, usuario y sede, incluyendo usuario deshabilitado y asignación vencida.
- Pruebas de aislamiento entre sedes/establecimientos y de no enumeración de pacientes.
- Casos de acceso sin JWT, JWT expirado, firma/issuer incorrectos y claims no confiables.
- Verificación de que operaciones privilegiadas no pueden invocarse desde cliente ni eludir controles por grants/RLS.
- Pruebas de Storage para lectura/escritura cruzada y URLs vencidas.
- Comprobar que rechazos de dominio y errores técnicos preservan correlación `request_id` y no filtran datos sensibles.
- Concurrencia para reservas y cambios de estado cuando se implemente agenda.

## 8. Riesgos y dependencias

No aprobar producción hasta resolver D-15 (ámbito de paciente), matriz institucional de roles, residencia/retención y administración de cuentas. Revisar políticas junto con cada migración; una tabla accesible por API sin política probada es un bloqueo de seguridad.

