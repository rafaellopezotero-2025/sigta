# SIGTA — Decisiones pendientes antes de implementación

**Propósito:** evitar que las decisiones de diseño se conviertan inadvertidamente en política institucional. Ningún punto de esta lista se considera aprobado por redactar la propuesta.

## 1. Decisiones institucionales y de producto

| ID | Decisión pendiente | Impacto | Propuesta para evaluar / condición de cierre |
|---|---|---|---|
| D-01 | Institución responsable, alcance y sedes del MVP | Organización, roles, operación | Identificar autoridad y ámbito por escrito |
| D-02 | Catálogo y nomenclatura oficial de roles | Grants, UI, RLS | Aprobar matriz institucional de funciones |
| D-03 | Alta, baja, bloqueo y recuperación de cuentas | Auth, soporte, auditoría | Definir responsables y doble control donde aplique |
| D-04 | Datos identificatorios obligatorios y tratamiento de duplicados | Pacientes y profesionales | Minimización, identificador, corrección y conciliación |
| D-05 | Reglas de matrícula y validación profesional | Profesionales | Fuente autorizada, ámbito y vigencia |
| D-06 | Catálogo de especialidades y sus equivalencias | Catálogo clínico | Fuente, responsable y mantenimiento |
| D-07 | Fuente, licencia y actualización de geografía de Entre Ríos | Localidades y calidad | Aprobar dataset y trazabilidad de versión |
| D-08 | Catálogo de coberturas/obras sociales y campos requeridos | Datos administrativos | Definir fuente, código y actualización |
| D-09 | Política de contacto y comunicación de pacientes | Turnos/notificaciones | Canales habilitados, consentimiento y contenido mínimo |
| D-10 | Retención, rectificación, baja lógica y conservación clínica | Historia/documentos | Revisión institucional/legal; no borrar por defecto |
| D-11 | Alcance de auditoría, acceso y retención | Seguridad y cumplimiento | Definir custodio, consulta y plazos |
| D-12 | Requisitos de accesibilidad e idioma | UI y operación | Validar con usuarios y normativa aplicable |
| D-13 | Capacidad de consultorio y excepción operativa | Sesiones y agenda | MVP propuesto: una sesión simultánea por consultorio; validar necesidades reales |
| D-14 | Cambios/cancelaciones de sesiones ocupadas | Continuidad asistencial | Autorización, historial, comunicación y procedimiento explícito |
| D-15 | Propietario y ámbito de visibilidad de paciente entre sedes/establecimientos | Modelo, RLS y seguridad | Bloquea DDL/RLS de pacientes hasta definir quién puede ver/atender y con qué relación |
| D-16 | Vinculación de documentos a evolución además de paciente/atención | Historia clínica y Storage | Resolver si la arquitectura requiere FK explícita; no inferirla |
| D-17 | Profesional-sede independiente de agenda | Acceso y administración | Confirmar si relación se deriva de actividad o se gestiona como asignación propia |
| D-18 | Aprobación de uso de firma/sello y validez de evoluciones | Historia clínica | Definir requisitos y evidencia antes de diseñar firma |
| D-19 | Datos mínimos de cobertura y vigencias | Paciente | Confirmar si relación temporal integra el MVP |
| D-20 | Objetivos operativos RPO/RTO y soporte | Despliegue/backups | Aprobar niveles y responsables |
| D-21 | Política de despliegue y actualización de producción | Infraestructura | Definir ventanas, rollback y aprobadores |

## 2. Decisiones técnicas/ADR previas al código

| ID | Tema | Decisión requerida | Bloquea |
|---|---|---|---|
| T-01 | Gateway | Resolver discrepancia de arquitectura Kong frente a Compose self-hosted documentado actualmente con Envoy predeterminado y Kong opcional | Compose productivo y operación de entrada |
| T-02 | API de dominio | Elegir runtime/framework y patrón de integración PostgreSQL/Auth | Primer servicio ejecutable |
| T-03 | PostgreSQL | Fijar versión compatible con stack Supabase y política de upgrade | Compose y pipeline de migraciones |
| T-04 | Secretos | Definir almacenamiento, generación, acceso y rotación | Cualquier entorno compartido |
| T-05 | Red | Fijar terminación TLS, dominios, puertos y segmentación | Despliegue Ubuntu |
| T-06 | Auditoría de rollback | Implementar patrón de evento de dominio confirmado y captura técnica posterior al rollback | Operaciones transaccionales auditables |
| T-07 | Idempotencia y concurrencia | Elegir claves de idempotencia, bloqueos y respuesta de conflicto por operación | Agenda/turnos |
| T-08 | Storage | Fijar límites, validación MIME, escaneo, política de URL temporal y backup | Documentación clínica |
| T-09 | Backups | Elegir cifrado, destino, frecuencia, restauración, RPO/RTO y retención | Datos operativos reales |
| T-10 | Observabilidad | Definir logs, alertas, acceso, retención y correlación `request_id` | Operación segura |

## 3. Observaciones de consistencia que requieren confirmación

1. El diagrama rector menciona Kong; la documentación oficial actual del Compose self-hosted presenta Envoy por defecto y Kong como configuración alternativa. No cambiar sin ADR.
2. La documentación rectora vincula documentos clínicos con paciente y atención opcional; la propuesta de Fase 2 pide asociación con evoluciones. Confirmar modelado explícito.
3. La historia clínica rectora es longitudinal mediante paciente, atención y evolución; no se justifica una tabla separada `historias_clinicas` sin nuevo requisito.
4. Roles y `usuario_rol_sede` son la estructura rectora; un catálogo de permisos configurable no se agrega sin necesidad aprobada.
5. Los contactos del paciente no demuestran representación legal. Vinculación de cuentas/pacientes o portal del paciente quedan fuera del MVP hasta decisión.
6. La configuración CLI local, PostgreSQL 17 y límite local de Storage no definen los parámetros productivos.

## 4. Puertas de aprobación

- **Antes de migraciones de usuarios/roles:** aprobar catálogo de roles, ciclo de vida de cuentas y gestión de secretos.
- **Antes de migraciones de pacientes o políticas RLS:** cerrar D-15, campos mínimos, duplicidad y acceso intersede.
- **Antes de despliegue compartido:** resolver T-01 a T-05 y T-09/T-10 según ambiente.
- **Antes de Storage clínico:** cerrar D-10, D-11 y T-08; políticas privadas probadas.
- **Antes de agenda transaccional:** cerrar D-13/D-14/D-09 y T-07; pruebas concurrentes y auditoría.
- **Antes de operar con datos reales:** aprobación institucional, legal/privacidad y seguridad, respaldo/restauración ensayados y control de acceso verificado.

## 5. Riesgos residuales

La mayor incertidumbre técnica es definir la frontera de autorización de pacientes y la configuración productiva compatible de gateway/stack. La mayor incertidumbre institucional corresponde a roles, acceso asistencial, retención y comunicación. Hasta resolverlas, la propuesta permite planificar entregas y pruebas sintéticas, pero no autoriza DDL productivo, exposición de tablas ni incorporación de datos reales.

