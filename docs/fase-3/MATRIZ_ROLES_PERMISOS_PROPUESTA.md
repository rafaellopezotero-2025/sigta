# SIGTA — Matriz inicial de roles y permisos propuesta

**Estado:** matriz de máximos para aprobación institucional; no son grants ni policies implementados.
**Principio:** todo permiso queda limitado por organización/sede vigente, relación con el recurso, finalidad y operación. “Sí” no equivale a acceso irrestricto.

## 1. Matriz resumida

`A` administración; `T` turnos/agenda; `P` identidad y datos administrativos de paciente; `HC` historia clínica; `D` documentos clínicos; `AUD` auditoría. `—` denegado por defecto. `Cond.` requiere asignación/contexto/autorización aprobados. `Técnico` indica acceso de infraestructura fuera de la app, no permiso de negocio.

| Rol propuesto | A | T | P | HC | D | AUD |
|---|---|---|---|---|---|---|
| Administrador técnico | Operación de host/servicios fuera de UI y sin uso clínico rutinario | — | — | — | — | Logs técnicos minimizados; eventos clínicos solo por procedimiento de incidente autorizado |
| Administrador institucional | Organizaciones/sedes, catálogos y altas de asignaciones dentro de su mandato; cambios auditados | Gestión operativa en ámbitos aprobados | Campos administrativos mínimos para su función | — por defecto; break-glass separado y auditado si se aprueba | — | Consulta de eventos administrativos/operativos según mandato; sin contenido clínico |
| Administrador de sede | Recursos, agendas y asignaciones de su sede dentro de delegación | Crear/cambiar/cancelar sesiones y turnos según política y permisos | Búsqueda y mantenimiento de campos necesarios de la sede | — | — | Eventos de su sede que necesite revisar; no auditoría clínica global |
| Recepción | — salvo catálogos/funciones autorizadas | Reservar, confirmar, cancelar dentro de ventana y gestionar recepción de sede | Alta/consulta/corrección administrativa mínima, con conflicto/duplicado sujeto a revisión | — | — | Solo sus acciones/errores operativos visibles por soporte aprobado; no consultar bitácora completa |
| Profesional de salud | —; datos propios laborales solo si se habilita | Leer su agenda; acciones sobre turnos propios explícitamente autorizadas | Identificar paciente de su atención; modificar datos clínicos solo por flujo clínico, no administrativos generales | Leer según relación asistencial; crear borrador y cerrar/adendar según reglas aprobadas | Cargar/leer documentos vinculados a paciente/atención permitidos | Eventos propios relevantes si política lo permite; no borrar ni alterar |
| Auditor | — | Lectura necesaria para el mandato, sin gestionar turnos | Lectura mínima o seudonimizada; identidad completa solo cuando sea necesaria y autorizada | Solo expediente/periodo/propósito formal; preferir lectura trazada y minimizada | Lectura/descarga auditada solo si el mandato incluye documentos | Consulta de eventos autorizados; solo lectura, con ámbito/periodo y trazabilidad |
| Usuario sin asignación activa | — | — | — | — | — | — |

## 2. Condiciones por rol

### Administrador técnico

La administración de Linux, Docker, red, secretos, backup y restauración pertenece al plano operativo y usa cuentas nominales separadas. No se crea `admin técnico` con acceso a la aplicación ni a historias clínicas. El acceso de emergencia a datos, si alguna vez se autoriza, requiere incidente concreto, aprobación/procedimiento, mínimo alcance, tiempo limitado, registro y revisión posterior. Copias de seguridad pueden contener datos sanitarios: acceso operativo a medios cifrados no autoriza inspección de contenido.

### Administrador institucional y de sede

No tienen acceso automático a evoluciones, diagnósticos o documentos. La administración de roles y sedes aplica solo a su ámbito, no permite autoasignarse privilegios ni conceder un rol superior. Las acciones de administración de cuentas requieren registro de actor y motivo; altas, bajas, MFA, SSO, recertificación y doble control dependen de ARQ-D-16/F2-D-03/F2-D-16.

### Recepción

Solo datos administrativos necesarios para identificar y operar el turno: nombre/identificador según política, contacto cuando sea necesario, sede, profesional, horario y estado de recepción. Ocultar columnas clínicas en vistas, endpoints, búsquedas, exports y logs, no solo en la interfaz. Correcciones de identidad o posibles duplicados siguen flujo revisable y auditable.

### Profesional de salud

La relación asistencial vigente y el contexto de atención controlan el acceso, no la mera pertenencia a la sede o tener un rol profesional. Autoría propia; borradores modificables bajo política; documentos y evoluciones cerrados preservan historial y se rectifican mediante adenda. Su asignación, reemplazo, derivación y acceso posterior al egreso requieren reglas institucionales.

### Auditor

Acceso de solo lectura, por mandato, alcance, finalidad y periodo aprobados; consulta y exportación también se auditan. Puede requerirse enmascaramiento. El cargo no supone acceso indiscriminado a toda la historia ni a secretos de infraestructura.

### Usuario sin asignación

La ausencia, vencimiento o revocación de asignación debe denegar el acceso a datos de dominio y cambios en la siguiente solicitud, aunque el JWT siga vigente. No es un rol de negocio ni una condición que la UI pueda corregir; requiere proceso de asignación institucional.

## 3. Reglas transversales

- Separar Auth (`auth.users` y sesión) de autorización SIGTA (perfil, rol, alcance, relación vigente). Claims y `user_metadata` no son fuente de privilegios modificables por el usuario.
- Rechazo por defecto si falta asignación, sede, propósito, vínculo asistencial o permiso. No inferir acceso a historia por ser administrador, operador, auditor o profesional registrado.
- La API valida identidad/autorización; PostgreSQL combina grants y RLS; funciones privilegiadas tienen owner, `search_path` y EXECUTE acotados, sin DML general ni bypass de comodidad.
- No exponer tablas clínicas en SELECT directo a `authenticated` hasta contar con diseño y pruebas; las lecturas clínicas autorizadas deben auditarse con `request_id`.
- No conceder `service_role` al navegador ni usarlo como identidad ordinaria de `api-sigta`. No crear cuentas compartidas.
- Una decisión institucional puede reducir estos máximos; no puede concederse acceso clínico por mera conveniencia técnica.

## 4. Pruebas de aceptación futuras

Para cada rol se probarán permisos positivos y negativos por sede y relación: usuario sin asignación; cuenta deshabilitada; asignación vencida; administrador sin lectura clínica; recepción sin documentos; profesional sin vínculo; auditor fuera de mandato; operador intentando usar API de negocio; llamada REST/Storage directa; claims manipulados; rol revocado con JWT aún válido. No se implementaron ni ejecutaron estas pruebas en Fase 3.0.

## 5. Decisiones requeridas

Institución y responsable de seguridad deben aprobar el catálogo de roles, delegaciones, alcance global/sede, ciclo de vida, MFA/SSO, recertificación, separación de funciones, auditoría y excepción break-glass (ARQ-D-16; F2-D-02/F2-D-03/F2-D-11). Hasta entonces esta matriz es propuesta y no habilita RLS ni grants.
