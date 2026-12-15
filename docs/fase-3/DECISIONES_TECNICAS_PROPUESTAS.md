# SIGTA — Decisiones técnicas propuestas para Fase 3

**Estado:** recomendaciones para ADR y prueba; no son configuración aprobada. Se consultaron fuentes oficiales al 15 de diciembre de 2026. Las referencias de versión deben revalidarse al abrir la implementación.

## 1. Resumen de recomendaciones

| ID | Tema | Recomendación para evaluar | Estado / condición |
|---|---|---|---|
| T-02 | API | Node.js 24 LTS + TypeScript + Fastify 5, servicio modular; JSON Schema/TypeBox estático, Zod en límites donde convenga, RPC/PostgREST con JWT original de usuario. | ADR y prueba de integración/Auth, transacciones RPC, soporte y despliegue pendientes. |
| T-03 | PostgreSQL | PostgreSQL 17 como major inicial alineada con Supabase self-hosted `v0.8.6` consultado y CLI local `17`; usar imagen exacta que incluya el release, no imagen genérica `postgres:17`. | Fijar tag/digest del stack compatible y política de upgrade en ADR. No seleccionar PostgreSQL 19 solo por ser upstream actual. |
| T-01 | Gateway | El Compose oficial `v0.8.6` tiene Envoy como gateway por defecto; Kong está como override opcional. Recomendar Envoy solo para despliegue basado en ese tag; requiere ADR y conciliación explícita con el rector, que nombra Kong. | Bloquea Compose productivo hasta decidir y registrar diferencias/versiones. |
| T-04 | Secretos | Separación por ambiente; secretos aleatorios server-side en archivos protegidos fuera del repo o gestor institucional; acceso mínimo, inventario y rotación ensayada. | Definir responsables, medio, recuperación de claves y procedimiento de rotación. |
| T-07 | Concurrencia | RPC transaccionales; lock común de sesión y recursos en orden estable; conteo bajo lock; idempotencia actor+operación+clave+hash; vencimiento por reloj de DB. | Operación en código/SQL y pruebas concurrentes siguen pendientes. |
| T-08 | Storage | Buckets privados; metadatos y autorización en DB; paths opacos; allowlist PDF/JPEG/PNG; validar bytes/MIME/size en servidor; URL firmada solo después de autorización y con TTL mínimo permitido. | Fijar límites, malware scan, lifecycle, consistencia backup y política de retención. |
| T-06/T-11 | Auditoría y conexión DB | Ruta ordinaria: JWT usuario reenviado a RPC/PostgREST. Errores post-rollback: camino técnico separado, escritor limitado y mismo `request_id`, sin presentarlo como RLS de usuario. | Validar contratos y roles contra release exacto; definir operación cuando DB/sink está caído. |
| T-09/T-10 | Backups/observabilidad | Copias cifradas coherentes de DB y objetos, restauración aislada con evidencia, logs mínimos correlacionados y sin PHI. | RPO/RTO, retención, destinos, custodios y alertas requieren aprobación. |

## 2. API `api-sigta` — T-02

### Propuesta

Evaluar **Node.js 24 LTS + TypeScript + Fastify 5**. Node 24 está en LTS y tiene una línea más madura para validar el ecosistema del scaffold; Node 26 también pasó a LTS en diciembre de 2026 y es alternativa si las dependencias SIGTA demuestran compatibilidad. Fastify 5 requiere Node 20 o posterior y aporta validación/serialización declarativa por JSON Schema. La versión exacta de parche se fija al crear el servicio, se mantiene en una línea LTS y se actualiza mediante cambios de seguridad revisados.

Fastify encaja con el scaffold TypeScript/Node, tiene bajo acoplamiento y soporta módulos/plugins para separar Auth, agenda, pacientes, clínica y auditoría sin obligar a adoptar una arquitectura pesada antes de conocer el dominio. NestJS ofrece módulos/decoradores y convenciones más estructuradas, pero añade abstracción y coste operativo; se justifica si el equipo ya tiene experiencia, varios equipos necesitan límites fuertes o el tamaño del servicio lo requiere. Express tiene más libertad pero requiere ensamblar más disciplina de validación y estructura. No se recomienda iniciar con microservicios.

### Contrato operativo propuesto

- Servicio único modular (monolito modular) en red privada de Compose, proceso no-root, health/readiness acotados; API versionada y DTOs allowlist.
- Middleware obtiene/valida access JWT de Supabase Auth en servidor: firma/JWKS según configuración, `iss`, `aud`, `exp`, `nbf`, `sub` y estado/roles/asignaciones consultados en datos confiables. No confiar en roles del body ni `user_metadata`.
- Validación JSON Schema declarativa, schemas versionados en código y respuesta serializada con lista permitida. Nunca compilar schemas suministrados por usuario; Fastify advierte que la compilación de schema genera código.
- Rutas ordinarias pasan el JWT original del usuario a RPC de PostgREST; no sustituirlo por `service_role`. RPC aplica autorización mutable, locks, constraints, idempotencia e historial en transacción.
- Para el fallo post-rollback, usar canal restringido separado, de solo inserción acotada, no leer o modificar clínica. Separar claramente denegación de dominio esperada y error técnico. Sin sink confiable, no declarar durable auditoría DB.
- Si se decide driver SQL directo, tratar API como frontera privilegiada: login dedicado `NOBYPASSRLS`, no owner/superuser, `SET LOCAL` dentro de transacción, pool reseteado, grants de rutinas y pruebas de spoofing. No dejar contexto de usuario en sesión reutilizable.
- Recomendación de pruebas: unitarias de contratos/validadores; integración con Auth/RPC/PostgreSQL del stack fijado; casos JWT/RLS; rechazo/rollback/`request_id`; concurrencia; carga/timeout y pruebas de seguridad. No usar service role para “simular” roles.

**Decisión:** recomendación técnica concreta para evaluación, no elección oficial. El ADR debe decidir runtime, framework, patrón de conexión, alojamiento, esquema de errores, límites, health, observabilidad, seguridad y soporte del equipo antes del primer servicio ejecutable.

## 3. PostgreSQL y Supabase self-hosted — T-03

La configuración local (`supabase/config.jsonc`) declara `db.major_version: 17`, pero solo describe CLI local. Al consultar documentación y fuente oficial Supabase self-hosted el 15-12-2026, el tag `self-hosted/v0.8.6` fija `supabase/postgres:17.6.1.136`; Supabase explica PostgreSQL 17 como major predeterminada del Compose. Por ello **PostgreSQL 17** es la propuesta compatible inicial para el stack/tag considerado. La política PostgreSQL upstream lista 19, 18 y 17 como soportadas en la fecha de consulta, pero “más nuevo upstream” no equivale a compatibilidad Supabase.

No fijar patch independiente ni actualizar el DB image aislado. En implementación se debe:

1. Elegir tag oficial self-hosted y registrar commit, imágenes/digests y origen.
2. Confirmar major, extensiones Supabase, init scripts, CLI, migraciones y extensiones SIGTA en staging local/aislado.
3. Fijar major común para local/CI/self-hosted y probar upgrade/restauración; PostgreSQL major upgrades no son una simple sustitución de imagen.
4. Revalidar si el tag vigente deja de usar PG17 o cambia el soporte antes de iniciar migraciones.

## 4. Gateway y Compose — T-01

El rector menciona Kong. La guía y el árbol oficial consultados señalan para `self-hosted/v0.8.6` Envoy como default y Kong disponible como override opcional; el changelog advierte que los overrides Kong están previstos para deprecación. No se atribuye auditoría de negocio a ningún gateway.

**Recomendación condicional:** si SIGTA adopta ese tag, usar el gateway incluido/default (Envoy) y registrar un ADR que ajuste el diseño de despliegue, documente rutas/headers/WebSocket/CORS/rate limits/TLS/Studio y pruebas; conservar el documento rector sin cambios hasta la aprobación documental. Si la institución exige Kong por controles o plugins, evaluar el override y ciclo de soporte del tag, y probar configuración completa antes de producción. No mezclar componentes de gateways ni traducir plugins por suposición.

## 5. Secretos, JWT y ambientes — T-04

- `VITE_*` son valores públicos; nunca incluir JWT secret, secret/service-role key, credenciales SQL, SMTP ni Storage privado en código, bundle, `.env.example`, logs o errores.
- Publicar únicamente publishable/anon key y URL del proyecto si el cliente Supabase la requiere. Esa clave identifica el proyecto, no concede acceso a datos protegidos sin Auth/grants/RLS.
- Generar secretos diferentes y aleatorios para local, CI, staging y producción; inventariar propietario, consumidor, permisos, creación y rotación. No copiar secretos entre ambientes ni usar defaults de Compose.
- Usar gestor institucional si existe; si Compose recibe archivos secretos desde el host, restringir permisos, backup de claves cifrado/separado y evitar volcar `env`/`docker inspect` en logs o tickets.
- Rotar JWT/API keys/DB passwords con procedimiento probado para servicios dependientes, solapamiento cuando aplique, invalidación y comunicación; probar recuperación sin exponer material secreto. MFA/SSO/expiración/revocación se decide con institución/seguridad.

## 6. Concurrencia e idempotencia — T-07

Reutilizar el protocolo de `ARQUITECTURA_SIGTA.md`/Fase 2: RPC de dominio y una transacción; bloquear `agenda_sesiones` para reservas/capacidad, bloquear paciente/recurso si la invariante lo requiere y adquirir locks de múltiples recursos en orden determinista; validar permisos/capacidad bajo lock; escribir turno, estado, historial y auditoría en unidad atómica.

La clave idempotente se limita a actor, operación y clave; hash semántico evita reutilización para distinto payload. Reintento idéntico devuelve resultado previo; petición distinta conflictúa. Para reserva pendiente, `reserva_expira_en` se calcula con reloj DB tras lock; un pendiente libera lógicamente cuando `reserva_expira_en <= clock_timestamp()`. La reserva materializa `expirado` e historial antes de volver a contar bajo ese lock. Worker es mantenimiento, no autoridad de cupo. Dos intentos sobre el último cupo no exceden capacidad. Parámetros operativos (TTL, estados, grupo, sobreturno, cancelación) son decisiones institucionales.

## 7. Storage privado — T-08

- Buckets privados; objetos sin nombres, documentos ni PHI en rutas. UUID opaco no sustituye autorización.
- PostgreSQL guarda `documentos_clinicos` como registro autorizado (paciente, atención opcional, origen, hash, MIME/tamaño/versión/actor/estado); bucket guarda bytes. No guardar URL firmada como autorización permanente.
- Permitir inicialmente solo formatos rectoras PDF/JPEG/PNG; verificar extensión, MIME detectado y firma binaria; límite por tipo/tamaño, dimensiones/resolución y malware se aprueba con capacidad operacional. Cuarentena/estados de carga incompleta y reconciliación protegen la frontera no atómica DB–Storage.
- Cada carga, lectura, preview, emisión de URL, descarga y reemplazo se autoriza contra paciente/atención/evento y se audita; mensajes, paths y logs no filtran PHI. URLs firmadas breves solo tras verificar permiso. El tag oficial consultado indica duración de URL de carga firmada de hasta 2 horas por defecto; no asumir que eso cumple el mínimo institucional, revisar soporte/configuración del tag antes de utilizar ese mecanismo.
- Backup/restore coordina corte de DB, objetos y hashes; retención, versiones, legal hold y purga siguen pendientes institucionales.

## Referencias oficiales de versión consultada

- [Tag `self-hosted/v0.8.6` y Compose](https://github.com/supabase/supabase/tree/self-hosted/v0.8.6/docker); [changelog de release](https://github.com/supabase/supabase/blob/self-hosted/v0.8.6/docker/CHANGELOG.md); [Postgres 17 por defecto](https://supabase.com/docs/guides/self-hosting/postgres-upgrade-17).
- [Versiones PostgreSQL soportadas](https://www.postgresql.org/support/versioning/).
- [Estado LTS de Node.js](https://nodejs.org/en/about/previous-releases); [requisitos Fastify 5](https://fastify.dev/docs/v5.7.x/Guides/Migration-Guide-V5/).
- [Validación/serialización Fastify](https://fastify.dev/docs/v5.7.x/Reference/Validation-and-Serialization/).
- [JWT de Supabase](https://supabase.com/docs/guides/auth/jwts).
