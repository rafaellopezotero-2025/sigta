# SIGTA — Decisiones pendientes antes de implementación

**Propósito:** evitar que las decisiones de diseño se conviertan inadvertidamente en política institucional. Ningún punto de esta lista se considera aprobado por redactar la propuesta.

**Convención de IDs:** los identificadores de este registro usan prefijo `F2-D-` y son propios de los documentos de diseño de Fase 2. No sustituyen los IDs `D-01`…`D-21` del registro de la sección 27 de `ARQUITECTURA_SIGTA.md`. Esta separación corrige una colisión detectada en los borradores.

## 1. Decisiones institucionales y de producto

| ID | Decisión pendiente | Impacto | Propuesta para evaluar / condición de cierre |
|---|---|---|---|
| F2-D-01 | Institución responsable, alcance y sedes del MVP | Organización, roles, operación | Identificar autoridad y ámbito por escrito |
| F2-D-02 | Catálogo y nomenclatura oficial de roles | Grants, UI, RLS | Aprobar matriz institucional de funciones |
| F2-D-03 | Alta, baja, bloqueo y recuperación de cuentas | Auth, soporte, auditoría | Definir responsables y doble control donde aplique |
| F2-D-04 | Datos identificatorios obligatorios y tratamiento de duplicados | Pacientes y profesionales | Minimización, identificador, corrección y conciliación |
| F2-D-05 | Reglas de matrícula y validación profesional | Profesionales | Fuente autorizada, ámbito y vigencia |
| F2-D-06 | Catálogo de especialidades y sus equivalencias | Catálogo clínico | Fuente, responsable y mantenimiento |
| F2-D-07 | Fuente, licencia y actualización de geografía de Entre Ríos | Localidades y calidad | Aprobar dataset y trazabilidad de versión |
| F2-D-08 | Catálogo de coberturas/obras sociales y campos requeridos | Datos administrativos | Definir fuente, código y actualización |
| F2-D-09 | Política de contacto y comunicación de pacientes | Turnos/notificaciones | Canales habilitados, consentimiento y contenido mínimo |
| F2-D-10 | Retención, rectificación, baja lógica y conservación clínica | Historia/documentos | Revisión institucional/legal; no borrar por defecto |
| F2-D-11 | Alcance de auditoría, acceso y retención | Seguridad y cumplimiento | Definir custodio, consulta y plazos |
| F2-D-12 | Requisitos de accesibilidad e idioma | UI y operación | Validar con usuarios y normativa aplicable |
| F2-D-13 | Capacidad de consultorio y excepción operativa | Sesiones y agenda | MVP propuesto: una sesión simultánea por consultorio; validar necesidades reales |
| F2-D-14 | Cambios/cancelaciones de sesiones ocupadas | Continuidad asistencial | Autorización, historial, comunicación y procedimiento explícito |
| F2-D-15 | Ámbito de propiedad e identidad del paciente y visibilidad entre sedes/establecimientos | Modelo, duplicidad, continuidad, RLS y auditoría | Depende de ARQ-D-15 (alcance organizativo) y ARQ-D-17 (identificación/duplicados); bloquea ownership/FKs, deduplicación y policies de pacientes. Alternativas: pertenencia a institución, establecimiento, sede o paciente compartido con acceso por relación. No elegir por inferencia. |
| F2-D-16 | Vinculación de documentos con evolución/eventos asistenciales además de paciente/atención | Historia clínica, integridad y Storage | Relacionada con ARQ-D-19 (estructura clínica), ARQ-D-20 (documentos/retención) y ARQ-D-11 (auditoría). No asumir FK ni retención. |
| F2-D-17 | Profesional-sede independiente de agenda | Acceso y administración | Relacionada con ARQ-D-15 y ARQ-D-16 (ámbito y roles); confirmar si actividad se deriva de agenda o se gestiona como asignación propia. |
| F2-D-18 | Aprobación de uso de firma/sello y validez de evoluciones | Historia clínica | Definir requisitos y evidencia antes de diseñar firma |
| F2-D-19 | Datos mínimos de cobertura y vigencias | Paciente | Confirmar si relación temporal integra el MVP |
| F2-D-20 | Objetivos operativos RPO/RTO y soporte | Despliegue/backups | Aprobar niveles y responsables |
| F2-D-21 | Política de despliegue y actualización de producción | Infraestructura | Definir ventanas, rollback y aprobadores |

## 2. Decisiones técnicas/ADR previas al código

| ID | Tema | Decisión requerida | Bloquea |
|---|---|---|---|
| T-01 | Gateway | Contrastar Kong/Envoy con tag/commit exacto del Compose self-hosted; decidir por ADR compatibilidad, mantenimiento, configuración, límites y actualización | Compose productivo y operación de entrada |
| T-02 | API de dominio | Elegir runtime/framework y patrón de integración PostgreSQL/Auth | Primer servicio ejecutable |
| T-03 | PostgreSQL | Fijar versión compatible con stack Supabase y política de upgrade | Compose y pipeline de migraciones |
| T-04 | Secretos | Definir almacenamiento, generación, acceso y rotación | Cualquier entorno compartido |
| T-05 | Red | Fijar terminación TLS, dominios, puertos y segmentación | Despliegue Ubuntu |
| T-06 | Auditoría de rollback | Implementar patrón de evento de dominio confirmado y captura técnica posterior al rollback | Operaciones transaccionales auditables |
| T-07 | Idempotencia y concurrencia | Elegir claves de idempotencia, bloqueos y respuesta de conflicto por operación | Agenda/turnos |
| T-08 | Storage | Fijar límites, validación MIME, escaneo, política de URL temporal y backup | Documentación clínica |
| T-09 | Backups | Elegir cifrado, destino, frecuencia, restauración, RPO/RTO y retención | Datos operativos reales |
| T-10 | Observabilidad | Definir logs, alertas, acceso, retención y correlación `request_id` | Operación segura |
| T-11 | Identidad de conexión PostgreSQL de la API | Elegir RPC/PostgREST con JWT usuario (recomendado) o driver directo con login SQL mínimo/contexto local; especificar roles/grants y probar que no se falsifica actor ni se evade RLS | Toda operación backend contra datos |

## 3. Observaciones de consistencia que requieren confirmación

1. La asignación de IDs D-xx local de borrador chocaba con el registro de arquitectura. Se renombró el registro de Fase 2 a F2-D-xx; ARQ-D-xx conserva su significado rector. En particular F2-D-15 es subdecisión paciente y depende de ARQ-D-15/17.
2. El diagrama rector menciona Kong; documentación de Supabase self-hosted describe según la generación del Compose un gateway Envoy predeterminado y Kong como alternativa. La configuración puede variar por versión; verificar artefacto/tag concreto y documentar ADR antes de elegir.
3. La documentación rectora vincula documentos clínicos con paciente y atención opcional; F2-D-16 mantiene pendiente asociación a evolución/eventos. La propuesta evalúa opciones sin añadir esquema aprobado.
4. La historia clínica rectora es longitudinal mediante paciente, atención y evolución; no se justifica una tabla separada `historias_clinicas` sin requisito.
5. Roles y `usuario_rol_sede` son la estructura rectora; no se agrega catálogo dinámico de permisos sin necesidad aprobada.
6. Los contactos del paciente no demuestran representación legal. Vinculación de cuenta/paciente o portal quedan condicionados a decisión y verificación.
7. La configuración CLI local, `db.major_version:17` y límite local de Storage no definen parámetros productivos.
8. Un login SQL directo no recibe automáticamente `auth.uid()`/rol de usuario. El contexto de claims debe proceder de JWT verificado y permanecer local a transacción; el patrón y role mapping se probarán contra versión self-hosted fijada.

### Correspondencia de decisiones relacionadas

| ID Fase 2 | Decisiones rectoras relacionadas | Alcance de la relación |
|---|---|---|
| F2-D-15 | ARQ-D-15 y ARQ-D-17 | El alcance organizativo y sedes condiciona ámbito/deduplicación del paciente; no reemplaza aprobación institucional de ninguno. |
| F2-D-16 | ARQ-D-11, ARQ-D-19 y ARQ-D-20 | Auditoría, estructura clínica y documentos/retención enmarcan la relación documental. |
| F2-D-17 | ARQ-D-15 y ARQ-D-16 | Alcance de sede y roles condicionan asignación profesional-sede. |

## 4. Puertas de aprobación

- **Antes de migraciones de usuarios/roles:** aprobar catálogo de roles, ciclo de vida de cuentas y gestión de secretos.
- **Antes de migraciones de pacientes o políticas RLS:** cerrar F2-D-15, campos mínimos, duplicidad y acceso intersede.
- **Antes de despliegue compartido:** resolver T-01 a T-05 y T-09/T-10 según ambiente.
- **Antes de Storage clínico:** cerrar F2-D-10, F2-D-11 y T-08; políticas privadas probadas.
- **Antes de agenda transaccional:** cerrar F2-D-13/F2-D-14/F2-D-09 y T-07; pruebas concurrentes y auditoría.
- **Antes de operar con datos reales:** aprobación institucional, legal/privacidad y seguridad, respaldo/restauración ensayados y control de acceso verificado.

## 5. Riesgos residuales

La mayor incertidumbre técnica es definir la frontera de autorización de pacientes y la configuración productiva compatible de gateway/stack. La mayor incertidumbre institucional corresponde a roles, acceso asistencial, retención y comunicación. Hasta resolverlas, la propuesta permite planificar entregas y pruebas sintéticas, pero no autoriza DDL productivo, exposición de tablas ni incorporación de datos reales.
