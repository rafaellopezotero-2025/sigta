# SIGTA — Bloqueos y dependencias para iniciar implementación

**Estado:** registro de preparación a 15 de diciembre de 2026. Ningún bloqueo se considera resuelto porque exista una recomendación en este paquete.

## 1. Bloqueos de entrada a la primera migración

| Prioridad | Bloqueo / decisión | Fuente | Qué impide | Responsable de cierre propuesto |
|---|---|---|---|---|
| Crítico | Alcance institucional, entidades organizativas, cantidad de sedes y volumen | ARQ-D-15; F2-D-01 | Ownership, FKs, scope RLS y planeamiento de capacidad. | Patrocinador institucional / operaciones |
| Crítico | Catálogo de roles, delegaciones, altas/bajas, revocación, MFA/SSO, recertificación | ARQ-D-16; F2-D-02/03 | Perfiles/roles, políticas Auth/RLS y administración segura. | Institución / seguridad |
| Crítico para pacientes | Ownership/visibilidad paciente, identificadores mínimos, duplicados, fusiones y excepciones | ARQ-D-17; F2-D-04/F2-D-15 | Tablas/policies de paciente, búsqueda, clave de dedupe y continuidad entre sedes. | Admisión / dirección médica / privacidad / jurídico |
| Crítico para auditoría | Eventos obligatorios, lectura clínica, rechazos, custodio, retención y manejo de caída/rollback | ARQ-D-11/D-21; F2-D-11; T-06 | Esquema de auditoría, operaciones sensibles y evidencia de acceso. | Seguridad/privacidad / jurídico / equipo técnico |
| Crítico para inicio Auth/API | Framework, contrato API, validación JWT, patrón de conexión DB y permisos | T-02/T-11 | Primer servicio y rol SQL/RPC confiables. | Equipo técnico / seguridad |
| Crítico para entorno compartido | Gateway, versiones Compose/PG, host, TLS/red, secretos y backups | ARQ-D-14; F2-D-20/21; T-01/T-03/T-04/T-05/T-09/T-10 | Compose, pipeline de migraciones, staging y cualquier ambiente con datos persistentes. | TI / seguridad / patrocinador |

Estos bloqueos admiten trabajo de bajo riesgo en diseño, contratos y pruebas ficticias; no habilitan crear tablas productivas ni exponer API.

## 2. Bloqueos por módulo

| Módulo / decisión | Dependencia | Bloquea específicamente |
|---|---|---|
| Geografía | F2-D-07, ARQ-D-13: fuente/licencia, versionado y responsable | Carga oficial de localidades; no impide una estructura geográfica sin datos reales si se aprueba. |
| Profesionales/especialidades | F2-D-05/06/17 y ARQ-D-05/06 | Validación de matrícula, fuente de especialidad y asignación profesional-sede. |
| Pacientes/contactos/cobertura | F2-D-04/08/09/15/19; ARQ-D-17 y ARQ-D-18 | Campos, uniqueness, privacidad, visibilidad, tutoría, contacto, número de afiliado y RLS. |
| Agenda/consultorio/sesión | F2-D-13/14; ARQ-D-01…D-08 y D-13 | Reglas de turno inicial, capacidad, consultorio, cancelación, reprogramación y notificación. |
| Turnos/idempotencia | T-07, T-06; decisiones de TTL/estado/sobreturno/cancelación | Garantías operativas; no debe implementarse parcialmente desde cliente. |
| Historia clínica | ARQ-D-11/D-19 y D-21; F2-D-10/11/18/19 | Modelo clínico, contenido, cierre/adendas, firma, terminologías, custodia y retención. |
| Documentos/Storage | F2-D-16/20/10/11; T-08/T-09 | Asociación a eventos, límites, malware, URL, backup consistente, retención y purga. |
| Comunicación externa | F2-D-09; ARQ-D-09 y D-21 | Canales, consentimiento, plantillas, plazo, privacidad, reintentos y respuesta a errores. Fuera de esta fase. |
| Datos reales/producción | Todas las anteriores y validación legal/médica/seguridad | Importación de pacientes, uso clínico, publicación y operación real. |

## 3. Registro de decisión con recomendación, aprobación y dependencia

| ID | Recomendación de Codex | Quién debe decidir/validar | Dependencias y estado |
|---|---|---|---|
| F2-D-15 | Evaluar identidad institucional compartida con acceso clínico por relación; alternativa 1 más simple si el ámbito es una única institución. | Patrocinador, admisión, dirección médica, privacidad/jurídico. | Pendiente; bloquea ownership y RLS de pacientes. |
| F2-D-02 | Matriz de siete roles de este paquete como máximos, con admin técnico separado y denegación sin asignación. | Institución y seguridad. | Pendiente; bloquea grants/roles y Auth operativo. |
| F2-D-04 / ARQ-D-17 | UUID interno; DNI opcional; identificador verificado acotado al ámbito; candidatos revisados manualmente y fusión trazable. | Admisión, dirección médica, privacidad/jurídico. | Pendiente; dependiente de F2-D-15. |
| F2-D-10 | Retención por clase de dato con eventos de inicio, custodio, excepciones, respaldo, rectificación y disposición; sin plazo inventado. | Custodio, dirección médica, jurídico y seguridad. | Pendiente; bloquea historia, documentos, auditoría y purga. |
| F2-D-09 | Captura de preferencias/consentimiento con finalidad y canal; mensajes de contenido clínico cero; no enviar en esta fase. | Institución, privacidad/jurídico, operaciones. | Pendiente; notificaciones externas fuera de alcance. |
| F2-D-16 | Paciente obligatorio + atención opcional; FK a evolución si vínculo único; asociación tipada solo si múltiples eventos son requisito. | Dirección médica, custodio documental, jurídico/privacidad. | Pendiente; bloquea esquema documental final. |
| T-02 | Node.js 24 LTS + TypeScript + Fastify 5 como candidato para servicio modular. | Equipo técnico con seguridad/operaciones. | ADR pendiente; bloquea API ejecutable. |
| T-03 | PostgreSQL 17 con release self-hosted compatible consultado; no inferir producción desde CLI local. | Equipo técnico/DBA/operaciones. | ADR/tag/digest y pruebas pendientes. |
| T-01 | Envoy default del Compose oficial v0.8.6 si se selecciona ese tag; resolver contradicción con Kong rector mediante ADR. | Equipo técnico/seguridad/operaciones; aprobación rectora de cambio si corresponde. | Pendiente; bloquea Compose productivo. |
| T-04/T-05 | Gestión de secretos por ambiente, red privada y perímetro TLS con responsable y rotación ensayada. | Seguridad/TI/institución. | Pendiente; bloquea ambientes compartidos. |
| T-06/T-07/T-11 | RPC/PostgREST con JWT usuario para operaciones ordinarias; canal restringido independiente para error post-rollback; locks comunes e idempotencia. | Equipo técnico/seguridad/DBA. | Especificación y pruebas previas al DDL transaccional. |
| T-08/T-09/T-10 | Storage privado, políticas/límites validados, backup coherente, logs sin PHI y RPO/RTO medidos. | Seguridad/TI/custodio/jurídico. | Pendiente; bloquea documentación clínica/producción. |

## 4. Orden recomendado de resolución

1. Definir institución, sedes, propósito MVP y responsables de decisiones.
2. Aprobar roles, asignaciones, ciclo de cuentas y frontera Auth/API; hacer threat review.
3. Resolver identidad, mínimos de pacientes y duplicados, y política de acceso intersede antes de ownership/RLS.
4. Aprobar auditoría y retención desde el primer agregado, incluidos fallos post-rollback.
5. Fijar releases/tag compatibles, gateway mediante ADR, PG major, secretos, red y backups antes de Compose productivo.
6. Resolver agenda/turnos y contactos antes de las transacciones de reserva/notificación.
7. Resolver contenido/cierre/retención clínica antes de historia; F2-D-16 y límites/backup antes de Storage clínico.
8. Obtener validación jurídica/médica/seguridad y autorización expresa de implementación para cada alcance.

## 5. Condición de desbloqueo

Un ítem se considera cerrado solo con evidencia registrada (acta, ADR, política o aprobación formal), autoridad designada, alcance y fecha. Cambiar `Pendiente` a “aprobado” exige actualización del registro rector por el responsable autorizado. Este paquete no cambia esos estados ni constituye aprobación.
